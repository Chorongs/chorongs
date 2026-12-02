"""
    상품 갱신 작업 ([최신 상품 갱신하기], ADMIN-04, EXT-01, 02의 6번 비교 저장, EXT-05)

    - 시작 (main.py POST /imports): import_job 1행 (RUNNING) → 작업 번호 바로 응답
      base_version(기준 버전)은 시작 때 일단 넣고, DONE 때 다시 씀 (ADMIN-04 '비교할 때의'):
      비교하려고 지금 상품을 읽는 시점에 상품 내용을 바꾼 마지막 이력 번호 (CONTENT_VERSION)
      동시에 1개 (B9): import_job 표를 잠그고 RUNNING이 있으면 IMPORT_RUNNING. 시작한 지 30분 넘은 RUNNING은 FAILED로 바꾸고 진행
      첫 적재(INIT 이력) 전에는 NOT_INITIALIZED: 빈 상품 표와 비교한 결과는 기준 버전이 없어 반영할 수 없으므로 (먼저 load.py)
    - 응답 뒤 (BackgroundTasks → run_import): 수집 → 지금 상품 읽기 → 정제 (첫 적재와 같은 clean_products) → 비교
      → 이전 작업의 import_item 삭제 → 바뀐 상품을 import_item에 저장 → DONE (출처 모두 실패, 정제 중 오류면 FAILED + 사유)
      (지금 상품을 정제보다 먼저 읽는 이유: 금감원 수집이 빠졌을 때 DB 은행 이름을 정제에 넘기기 위해)
      이 단계에서 loan_product는 바꾸지 않음. 반영은 publish.py
    - 진행 확인 (main.py GET /imports/{job_id}, GET /imports/latest): read_job, read_latest_job (가장 최근 작업, 화면을 다시 열었을 때)
      시작한 지 30분 넘은 RUNNING은 읽을 때 FAILED로 바꾸고 그 상태로 응답 (서버가 갱신 중에 꺼져 남은 작업이 다음 갱신을 막지 않게)
      다른 일(반영, 되돌리기, 늦게 끝나 결과를 저장하는 갱신 등)이 표나 그 작업 행을 잠그고 있으면 기다리지 않고 이번 응답만 FAILED (DB는 다음에 읽을 때 바꿈)
    - 항목 미리 보기 (main.py GET /imports/{job_id}/items/{item_id}): read_item (지금 값과 반영할 값)
    - 비교 구분: NEW 신규 / CHANGE 변경 / REMOVE 판매 종료 / REOPEN 다시 게시 (판매 종료 상품이 다시 옴) / CHECK 확인 필요 (반영 불가)
    - 비교하는 칸: 상품 내용 칸 (COMPARE_COLS) + 칩 (tags) + 구간 금리 (rates) + 금감원 공시월 (dcls_month)
      base_date (서민은 수집한 날이라 매번 바뀜), raw_json (제출일이 들어 있음)은 비교하지 않고 반영할 때만 새 값으로 씀
    - 같은 상품 맞추기: (source, loan_type, source_code). 서민 seq가 바뀌면 상품명 + 제공기관명으로 맞춤
    - 실패한 출처의 상품은 판매 종료로 보지 않음 (B13). 숨긴 상품은 바뀌면 CHANGE + hidden_yn Y (반영해도 숨김 유지)
"""
import json
import logging
import time
import xml.etree.ElementTree as ET
from datetime import date, datetime
from decimal import Decimal

import requests
from sqlalchemy import CLOB, bindparam, text
from sqlalchemy.exc import DBAPIError

from app.clean import WORDS, clean_products, drop_closed
from app.collect import collect_fss, collect_kinfa
from app.load import PRODUCT_COLS, dcls_month, product_key

logger = logging.getLogger(__name__)

COLLECTORS = {"KINFA": collect_kinfa, "FSS": collect_fss}
SOURCE_ORDER = ("KINFA", "FSS")             # import_job.sources, product_update_history.source 값 순서 ('KINFA,FSS')
COMPARE_COLS = [c for c in PRODUCT_COLS if c not in ("base_date", "raw_json")]
STALE_MINUTES = 30      # 이 시간 넘게 RUNNING이면 멈춘 작업으로 보고 FAILED
STALE_MSG = f"{STALE_MINUTES}분 넘게 끝나지 않아 실패 처리"   # 멈춘 작업을 FAILED로 바꿀 때 error_msg
KEEP_HOURS = 24         # DONE 뒤 이 시간이 지나면 EXPIRED (반영 불가)


# ---------- 오류 (main.py가 상태 코드로 바꿈) ----------

class JobConflict(Exception):
    """
        409. detail: IMPORT_RUNNING 진행 중 / IMPORT_EXPIRED 24시간 지남 또는 DONE 아님 / VERSION_CONFLICT 기준 버전 다름
        / NOTHING_TO_ROLLBACK 되돌릴 변경 기록 없음 / NOT_INITIALIZED 첫 적재 전 (이력 없음)
    """

    def __init__(self, detail):
        super().__init__(detail)
        self.detail = detail


class NotPublishable(Exception):
    """422 NOT_PUBLISHABLE: 확인 필요 항목이 섞임, 이 작업에 없는 항목 번호"""


class NotFound(Exception):
    """404: 없는 작업 번호, 없는 이력 번호"""


# ---------- SQL ----------

# 갱신 시작, 반영, 되돌리기, Spring 자동 판매 종료, 다시 게시가 같이 씀
# 상품을 여러 개 바꾸는 일은 한 번에 하나씩 (커밋하면 풀림)
LOCK_JOBS = text("LOCK TABLE import_job IN EXCLUSIVE MODE")
FAIL_STALE_JOBS = text("UPDATE import_job SET job_status = 'FAILED', error_msg = :msg, finished_at = SYSDATE "
                       "WHERE job_status = 'RUNNING' AND created_at < SYSDATE - :minutes / 1440")
COUNT_RUNNING = text("SELECT COUNT(*) FROM import_job WHERE job_status = 'RUNNING'")
# 되돌리기 기준 버전: 숨기기, 다시 보이기까지 포함한 마지막 이력 번호 (ADMIN-05, 그사이 어떤 이력이든 생기면 409)
LAST_VERSION = text("SELECT MAX(history_id) FROM product_update_history")
# 갱신 기준 버전: 상품 내용을 바꾸는 이력(첫 적재, 반영, 되돌리기)만 봄
# 숨기기, 다시 보이기, 자동 판매 종료는 상태만 바꾸고, 반영할 때 지금 상태를 그대로 지키므로(publish_status) 비교 결과를 낡게 하지 않음
CONTENT_VERSION = text("SELECT MAX(history_id) FROM product_update_history "
                       "WHERE action_type IN ('INIT', 'PUBLISH', 'ROLLBACK')")
INSERT_JOB = text("INSERT INTO import_job (job_status, sources, base_version, requested_by) "
                  "VALUES ('RUNNING', :sources, :base_version, :admin_id)")
NEW_JOB_ID = text("SELECT MAX(job_id) FROM import_job WHERE job_status = 'RUNNING'")   # 표를 잠근 뒤라 방금 넣은 행

# RUNNING일 때만 끝냄: 30분 넘어 FAILED로 바뀐 옛 작업이 늦게 끝나도 DONE으로 되살아나지 않게 (바뀐 행 0이면 결과 버림)
FINISH_JOB = text("UPDATE import_job SET job_status = :status, source_result = :source_result, error_msg = :error, "
                  "finished_at = SYSDATE WHERE job_id = :job_id AND job_status = 'RUNNING'"
                  ).bindparams(bindparam("source_result", type_=CLOB))
SET_BASE_VERSION = text("UPDATE import_job SET base_version = :base_version WHERE job_id = :job_id")   # 비교할 때의 버전
DELETE_OLD_ITEMS = text("DELETE FROM import_item WHERE job_id <> :job_id")
INSERT_ITEM = text(
    "INSERT INTO import_item (job_id, diff_type, product_id, source, product_name, company_name, "
    "changed_fields, check_reasons, hidden_yn, after_data) "
    "VALUES (:job_id, :diff_type, :product_id, :source, :product_name, :company_name, "
    ":changed_fields, :check_reasons, :hidden_yn, :after_data)"
).bindparams(bindparam("after_data", type_=CLOB))

# 24시간, 30분 판단은 DB 시각(SYSDATE) 기준 (FastAPI PC와 DB 서버의 시간이 다를 수 있음)
SELECT_JOB = text("SELECT job_id, job_status, base_version, source_result, created_at, finished_at, "
                  "CASE WHEN finished_at < SYSDATE - :hours / 24 THEN 1 ELSE 0 END AS expired, "
                  "CASE WHEN job_status = 'RUNNING' AND created_at < SYSDATE - :minutes / 1440 THEN 1 ELSE 0 END AS stale "
                  "FROM import_job WHERE job_id = :job_id")
# 멈춘 작업 1개를 FAILED로 (FAIL_STALE_JOBS에 작업 번호만 더함. 그사이 끝났으면 RUNNING이 아니라 안 바뀜)
FAIL_STALE_JOB = text(FAIL_STALE_JOBS.text + " AND job_id = :job_id")
# 그 작업 행을 기다리지 않고 잠금: 반영, 되돌리기 등이 표를, 또는 다른 요청이 그 행을 잠그고 있으면 바로 ORA-00054 (진행 확인이 몇 분씩 묶이지 않게)
LOCK_JOB_ROW = text("SELECT job_id FROM import_job WHERE job_id = :job_id FOR UPDATE NOWAIT")
LATEST_JOB_ID = text("SELECT MAX(job_id) FROM import_job")    # 가장 최근 작업 (화면을 다시 열었을 때 이어서 보기)
SELECT_ITEMS = text("SELECT item_id, diff_type, product_id, product_name, company_name, source, "
                    "changed_fields, check_reasons, hidden_yn FROM import_item WHERE job_id = :job_id ORDER BY item_id")

SELECT_ITEM = text("SELECT item_id, diff_type, product_id, changed_fields, after_data FROM import_item "
                   "WHERE job_id = :job_id AND item_id = :item_id")
SELECT_ONE_PRODUCT = text(f"SELECT {', '.join(PRODUCT_COLS)} FROM loan_product WHERE product_id = :product_id")
SELECT_ONE_PRODUCT_TAGS = text("SELECT t.tag_type, t.tag_value FROM product_tag pt JOIN tag t ON t.tag_id = pt.tag_id "
                               "WHERE pt.product_id = :product_id")
SELECT_ONE_RATES = text("SELECT rate_kind, rate_key, rate_min, rate_max, rate_source FROM product_rate "
                        "WHERE product_id = :product_id")

SELECT_PRODUCTS = text(f"SELECT product_id, product_status, {', '.join(PRODUCT_COLS)} FROM loan_product")
SELECT_PRODUCT_TAGS = text("SELECT pt.product_id, t.tag_type, t.tag_value "
                           "FROM product_tag pt JOIN tag t ON t.tag_id = pt.tag_id")
SELECT_RATES = text("SELECT product_id, rate_kind, rate_key, rate_min, rate_max, rate_source FROM product_rate")
# 관리자가 자동 판매 종료 확인에서 다시 게시한 적 있는 상품 (ADMIN-10 REOPEN 기록)
SELECT_REOPENED_IDS = text("SELECT DISTINCT product_id FROM product_snapshot WHERE check_result = 'REOPEN'")


# ---------- 값 비교 (DB 없이 쓰는 함수) ----------

def norm(value):
    """비교용 값 통일: DB Decimal과 정제 float, DB datetime과 정제 date를 같게 봄"""
    if value is None or isinstance(value, bool):
        return value
    if isinstance(value, (int, float, Decimal)):
        return Decimal(str(value))
    if isinstance(value, datetime):
        return value.date()
    return value


def tag_set(tags):
    return {(t["tag_type"], t["tag_value"]) for t in tags}


def rate_set(rates):
    return {(r["rate_kind"], r["rate_key"], norm(r["rate_min"]), norm(r["rate_max"]), r["rate_source"]) for r in rates}


def changed_fields(current, new):
    """지금 상품(current)과 정제 상품(new)에서 다른 칸 이름. 칩은 'tags', 구간 금리는 'rates', 공시월은 'dcls_month'"""
    fields = [c for c in COMPARE_COLS if norm(current[c]) != norm(new[c])]
    if tag_set(current["tags"]) != tag_set(new["tags"]):
        fields.append("tags")
    if rate_set(current["rates"]) != rate_set(new["rates"]):
        fields.append("rates")
    if new["source"] == "FSS" and dcls_month(current) != dcls_month(new):
        fields.append("dcls_month")
    return fields


def match_products(existing, cleaned):
    """
        정제 상품마다 지금 상품 찾기 → ([(정제 상품, 지금 상품 또는 None)], 맞춘 지금 상품 번호 집합)

        1차: 열쇠 (source, loan_type, source_code)
        2차: 서민은 seq가 바뀔 수 있어 열쇠로 못 찾으면 상품명 + 제공기관명으로 아직 안 맞은 지금 상품과 맞춤
    """
    by_key = {product_key(e): e for e in existing}
    pairs, matched = [], set()
    for p in cleaned:
        current = by_key.get(product_key(p))
        if current is not None:
            matched.add(current["product_id"])
        pairs.append([p, current])

    by_name = {}
    for e in existing:
        if e["source"] == "KINFA" and e["product_id"] not in matched:
            by_name.setdefault((e["product_name"], e["company_name"]), []).append(e)
    for pair in pairs:
        p, current = pair
        if current is None and p["source"] == "KINFA":
            candidates = by_name.get((p["product_name"], p["company_name"]))
            if candidates:
                pair[1] = candidates.pop(0)
                matched.add(pair[1]["product_id"])
    return [tuple(pair) for pair in pairs], matched


def after_data(product):
    """반영할 정제 결과 (import_item.after_data): 상품 칸 + 칩 + 구간 금리"""
    return {**{c: product[c] for c in PRODUCT_COLS}, "tags": product["tags"], "rates": product["rates"]}


def _item(diff_type, current, new, fields=(), reasons=()):
    shown = new if new is not None else current
    return {
        "diff_type": diff_type,
        "product_id": current["product_id"] if current is not None else None,
        "source": shown["source"],
        "product_name": shown["product_name"],
        "company_name": shown["company_name"],
        "changed_fields": list(fields),
        "check_reasons": list(reasons),
        "hidden_yn": "Y" if current is not None and current["product_status"] == "HIDDEN" else "N",
        "after_data": after_data(new) if new is not None else None,
    }


def compare(existing, cleaned, sources, expired=(), reopened_ids=frozenset()):
    """
        지금 상품(existing: DB 행 + tags + rates)과 정제 상품(cleaned)을 비교해 import_item에 넣을 항목 목록

        - sources: 수집에 성공한 출처. 실패한 출처의 상품은 REMOVE로 보지 않음
        - 확인 필요(check_reasons)가 있으면 지금 상품이 있어도 CHECK
        - CLOSED 상품이 다시 오면 REOPEN, 바뀐 칸이 없으면 항목 없음
        - expired: 출처에는 있지만 공시 종료일이 지나 정제에서 빠진 상품. 관리자가 다시 게시해 종료일을 비운 상품
          (reopened_ids)이 여기에만 있으면 REMOVE로 보지 않음 (판매가 계속된다는 관리자 확인을 지킴.
          출처 종료일이 미래로 바뀌면 cleaned에 들어와 평소처럼 비교됨)
    """
    pairs, matched = match_products(existing, cleaned)
    _, expired_matched = match_products(existing, expired)
    kept = {e["product_id"] for e in existing
            if e["product_id"] in expired_matched and e["product_id"] in reopened_ids and e["disclose_end"] is None}
    items = []
    for new, current in pairs:
        fields = changed_fields(current, new) if current is not None else []
        if new["check_reasons"]:
            items.append(_item("CHECK", current, new, fields, new["check_reasons"]))
        elif current is None:
            items.append(_item("NEW", None, new))
        elif current["product_status"] == "CLOSED":
            items.append(_item("REOPEN", current, new, fields))
        elif fields:
            items.append(_item("CHANGE", current, new, fields))

    for current in existing:
        if (current["source"] in sources and current["product_id"] not in matched
                and current["product_id"] not in kept and current["product_status"] != "CLOSED"):
            items.append(_item("REMOVE", current, None))
    return items


DATE_FORMAT = "%Y-%m-%d %H:%M"      # 저장 JSON의 날짜 글. Spring 응답 규칙 'yyyy-MM-dd HH:mm'과 같게 (be_common '날짜 응답')


def json_default(value):
    """JSON으로 못 바꾸는 값: 날짜는 'yyyy-MM-dd HH:mm', Decimal은 숫자"""
    if isinstance(value, datetime):
        return value.strftime(DATE_FORMAT)
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day).strftime(DATE_FORMAT)
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    return str(value)


def to_json(data):
    return json.dumps(data, ensure_ascii=False, default=json_default)


def item_row(job_id, item):
    """비교 항목 1개 → import_item 행 (목록은 쉼표로 이어 붙임, 빈 목록은 NULL)"""
    return {
        "job_id": job_id,
        "diff_type": item["diff_type"],
        "product_id": item["product_id"],
        "source": item["source"],
        "product_name": item["product_name"],
        "company_name": item["company_name"],
        "changed_fields": ",".join(item["changed_fields"]) or None,
        "check_reasons": ",".join(item["check_reasons"]) or None,
        "hidden_yn": item["hidden_yn"],
        "after_data": to_json(item["after_data"]) if item["after_data"] is not None else None,
    }


def split_list(value):
    """쉼표로 이어 붙인 칸 → 목록 (NULL은 빈 목록)"""
    return value.split(",") if value else []


def db_bank_names(existing):
    """
        금감원 수집이 빠진 불러오기에서 서민 취급기관 대조에 쓸 은행 이름: DB 금감원 상품의 원본 권역 코드로
        (clean.fss_bank_names와 같은 기준. 빈 목록으로 정제하면 은행 상품이 '기타'가 되어 서민 상품이 대량 CHANGE로 뜸)
    """
    group = WORDS["COMPANY"]["kinfa_bank"]["group"]
    return {p["company_name"] for p in existing
            if p["source"] == "FSS" and json.loads(p["raw_json"]).get("base", {}).get("top_fin_grp_no") == group}


def source_results(sources, collected, errors, products):
    """출처별 결과 (import_job.source_result, 응답 source_results)"""
    return [{"source": source,
             "success": source in collected,
             "count": sum(p["source"] == source for p in products),
             "error": errors.get(source)}
            for source in sources]


# ---------- 수집 ----------

def collect_sources(sources):
    """
        출처마다 수집. 한 출처가 실패해도 나머지는 계속 (B13)
        → (원본 표 {CSV 이름: 행 목록}, 성공한 출처 목록, {실패한 출처: 사유})
    """
    tables, collected, errors = {}, [], {}
    with requests.Session() as session:
        for source in sources:
            start = time.time()
            try:
                tables.update(COLLECTORS[source](session))
                collected.append(source)
                logger.info("%s 수집 끝: %.1f초", source, time.time() - start)
            except requests.RequestException as e:
                # 예외 메시지에 키가 든 주소가 있어서 예외 이름만 남김
                errors[source] = type(e).__name__
                logger.error("%s 수집 실패, 건너뜀: %s", source, errors[source])
            except (RuntimeError, ValueError, ET.ParseError) as e:
                errors[source] = str(e)
                logger.error("%s 수집 실패, 건너뜀: %s", source, errors[source])
    return tables, collected, errors


# ---------- DB ----------

def read_products(conn):
    """지금 상품 전부: loan_product 행 + tags + rates (비교, 변경 기록용)"""
    products = {}
    for row in conn.execute(SELECT_PRODUCTS):
        products[row.product_id] = {**row._mapping, "tags": [], "rates": []}
    for row in conn.execute(SELECT_PRODUCT_TAGS):
        products[row.product_id]["tags"].append({"tag_type": row.tag_type, "tag_value": row.tag_value})
    for row in conn.execute(SELECT_RATES):
        products[row.product_id]["rates"].append({"rate_kind": row.rate_kind, "rate_key": row.rate_key,
                                                  "rate_min": row.rate_min, "rate_max": row.rate_max,
                                                  "rate_source": row.rate_source})
    return list(products.values())


def start_job(conn, sources, admin_id):
    """
        작업 1행 만들고 번호 돌려줌 (conn은 트랜잭션 안)
        진행 중 작업이 있으면 JobConflict(IMPORT_RUNNING), 첫 적재(INIT 이력) 전이면 JobConflict(NOT_INITIALIZED)
    """
    conn.execute(LOCK_JOBS)     # 동시에 두 작업이 시작되지 않게 (커밋하면 풀림)
    conn.execute(FAIL_STALE_JOBS, {"msg": STALE_MSG, "minutes": STALE_MINUTES})
    if conn.execute(COUNT_RUNNING).scalar():
        raise JobConflict("IMPORT_RUNNING")

    base_version = conn.execute(CONTENT_VERSION).scalar()
    if base_version is None:    # 이력이 없음 = 첫 적재 전. 빈 표와 비교한 결과는 반영할 수 없으니 시작하지 않음
        raise JobConflict("NOT_INITIALIZED")

    conn.execute(INSERT_JOB, {"sources": ",".join(sources), "base_version": base_version, "admin_id": admin_id})
    return conn.execute(NEW_JOB_ID).scalar()


def run_import(engine, job_id, sources):
    """응답 뒤 이어서 하는 일 (BackgroundTasks): 수집 → 정제 → 비교 → import_item 저장 → DONE / FAILED"""
    results = None
    try:
        tables, collected, errors = collect_sources(sources)
        if not collected:
            results = source_results(sources, collected, errors, [])
            raise RuntimeError("출처 모두 실패: " + ", ".join(f"{s} {e}" for s, e in errors.items()))

        # 기준 버전(상품 내용을 바꾼 마지막 이력 번호)을 상품보다 먼저 읽음: 둘 사이에 다른 반영이 끝나도
        # 옛 버전이 붙어 반영 때 409로 막힘 (반대 순서면 옛 상품과 비교한 결과에 새 버전이 붙어 막히지 않음)
        with engine.connect() as conn:
            base_version = conn.execute(CONTENT_VERSION).scalar()
            existing = read_products(conn)
            reopened_ids = {row.product_id for row in conn.execute(SELECT_REOPENED_IDS)}
        today = date.today()
        bank_names = None if "FSS" in collected else db_bank_names(existing)   # 금감원이 빠지면 DB 은행 이름으로
        # 종료일이 지난 상품도 받아 둔 뒤 나눔 (date.min이면 정제가 아무것도 안 뺌): 다시 게시한 상품을 판매 종료로 띄우지 않으려고
        cleaned = clean_products(tables, collected, today, date.min, bank_names)
        products = drop_closed(cleaned, today)
        expired = [p for p in cleaned if p["disclose_end"] is not None and p["disclose_end"] < today]
        results = source_results(sources, collected, errors, products)
        items = compare(existing, products, collected, expired, reopened_ids)

        with engine.begin() as conn:
            done = conn.execute(FINISH_JOB, {"job_id": job_id, "status": "DONE", "source_result": to_json(results),
                                             "error": None})
            if done.rowcount == 0:      # 30분 넘어 FAILED로 바뀐 뒤 늦게 끝난 작업 → 결과 버림
                logger.warning("갱신 작업 %d는 이미 RUNNING이 아니라 결과를 저장하지 않음", job_id)
                return
            conn.execute(SET_BASE_VERSION, {"job_id": job_id, "base_version": base_version})
            conn.execute(DELETE_OLD_ITEMS, {"job_id": job_id})
            if items:
                conn.execute(INSERT_ITEM, [item_row(job_id, item) for item in items])
        logger.info("갱신 작업 %d 끝: 정제 %d개, 바뀐 상품 %d개", job_id, len(products), len(items))
    except Exception as e:     # 어떤 오류든 작업을 FAILED로 남겨야 다음 갱신이 막히지 않음
        logger.exception("갱신 작업 %d 실패", job_id)
        try:
            with engine.begin() as conn:
                conn.execute(FINISH_JOB, {"job_id": job_id, "status": "FAILED",
                                          "source_result": to_json(results) if results else None,
                                          "error": f"{type(e).__name__}: {e}"[:500]})
        except Exception:      # DB까지 안 되면 로그만 (30분 뒤 다음 갱신이 FAILED로 바꿈)
            logger.exception("갱신 작업 %d FAILED 기록 실패", job_id)


def read_latest_job(conn):
    """가장 최근 작업의 진행 상태 (GET /imports/latest). 작업이 하나도 없으면 None. 응답 모양, EXPIRED, 멈춘 작업 처리는 read_job과 같음"""
    job_id = conn.execute(LATEST_JOB_ID).scalar()
    return None if job_id is None else read_job(conn, job_id)


def lock_job_row(conn, job_id):
    """그 작업 행을 기다리지 않고 잠금 (같은 트랜잭션의 UPDATE 전). 다른 일이 표나 그 행을 잠그고 있으면 False (ORA-00054)"""
    try:
        conn.execute(LOCK_JOB_ROW, {"job_id": job_id})
        return True
    except DBAPIError as e:
        if "ORA-00054" in str(e):
            return False
        raise


def read_job(conn, job_id):
    """
        진행 상태 응답 (GET /imports/{job_id}). 없는 작업은 None. DONE 뒤 24시간 지났으면 EXPIRED로 보여 줌
        시작한 지 30분 넘은 RUNNING은 FAILED로 바꾼 뒤 다시 읽어 응답 (conn은 트랜잭션 안. 멈춘 작업일 때만 UPDATE)
        다른 일이 표나 그 작업 행을 잠그고 있으면 기다리지 않고 이번 응답만 FAILED (DB는 다음에 읽을 때 바꿈. 이때 끝난 시각은 비어 있음)
    """
    params = {"job_id": job_id, "hours": KEEP_HOURS, "minutes": STALE_MINUTES}
    job = conn.execute(SELECT_JOB, params).first()
    if job is None:
        return None
    is_failed_now = False   # 멈춘 작업인데 잠겨 있어 DB는 아직 RUNNING
    if job.stale:
        if lock_job_row(conn, job_id):
            conn.execute(FAIL_STALE_JOB, {"job_id": job_id, "msg": STALE_MSG, "minutes": STALE_MINUTES})
            job = conn.execute(SELECT_JOB, params).first()
        else:
            is_failed_now = True

    if is_failed_now:
        status = "FAILED"
    else:
        status = "EXPIRED" if job.job_status == "DONE" and job.expired else job.job_status
    items = [{"item_id": row.item_id, "diff_type": row.diff_type, "product_id": row.product_id,
              "product_name": row.product_name, "company_name": row.company_name, "source": row.source,
              "changed_fields": split_list(row.changed_fields), "check_reasons": split_list(row.check_reasons),
              "hidden_yn": row.hidden_yn}
             for row in conn.execute(SELECT_ITEMS, {"job_id": job_id})]
    return {"job_id": job.job_id, "job_status": status, "base_version": job.base_version,
            "created_at": job.created_at, "finished_at": job.finished_at,
            "source_results": json.loads(job.source_result) if job.source_result else [], "items": items}


def preview_data(product):
    """미리 보기 값: after_data 모양에서 원문(raw_json)을 빼고 공시월(dcls_month)을 더함. 날짜, Decimal은 저장 JSON과 같은 글, 숫자로"""
    data = {key: value for key, value in product.items() if key != "raw_json"}
    data["dcls_month"] = dcls_month(product)
    return json.loads(to_json(data))


def read_current_product(conn, product_id):
    """지금 상품 1개 (after_data 모양: 상품 칸 + 칩 + 구간 금리). 없으면 None"""
    row = conn.execute(SELECT_ONE_PRODUCT, {"product_id": product_id}).first()
    if row is None:
        return None
    tags = [{"tag_type": r.tag_type, "tag_value": r.tag_value}
            for r in conn.execute(SELECT_ONE_PRODUCT_TAGS, {"product_id": product_id})]
    rates = [{"rate_kind": r.rate_kind, "rate_key": r.rate_key, "rate_min": r.rate_min, "rate_max": r.rate_max,
              "rate_source": r.rate_source}
             for r in conn.execute(SELECT_ONE_RATES, {"product_id": product_id})]
    return {**{c: getattr(row, c) for c in PRODUCT_COLS}, "tags": tags, "rates": rates}


def read_item(conn, job_id, item_id):
    """
        바뀐 상품 1개 미리 보기 (GET /imports/{job_id}/items/{item_id}). 이 작업에 없는 항목은 None
        before = 지금 사이트 값 (신규는 None), after = 반영할 값 (판매 종료는 None). 둘 다 원문(raw_json)은 뺌
    """
    item = conn.execute(SELECT_ITEM, {"job_id": job_id, "item_id": item_id}).first()
    if item is None:
        return None
    current = read_current_product(conn, item.product_id) if item.product_id is not None else None
    return {"item_id": item.item_id, "diff_type": item.diff_type, "product_id": item.product_id,
            "changed_fields": split_list(item.changed_fields),
            "before": preview_data(current) if current is not None else None,
            "after": preview_data(json.loads(item.after_data)) if item.after_data else None}
