"""불러오기 비교 (imports.py) 테스트: DB 없이 되는 함수만
(compare, changed_fields, match_products, item_row / read_job, read_latest_job, read_item, start_job은 가짜 conn)
"""
import json
from datetime import date, datetime
from decimal import Decimal

import pytest
from sqlalchemy.exc import DBAPIError

from app.imports import (STALE_MSG, JobConflict, after_data, changed_fields, compare, db_bank_names, item_row,
                         match_products, norm, read_item, read_job, read_latest_job, source_results, split_list,
                         start_job, to_json)
from app.load import PRODUCT_COLS

RAW_FSS = json.dumps({"base": {"dcls_month": "202611", "fin_co_subm_day": "202611101200", "top_fin_grp_no": "020000"},
                      "options": []})


def _product(**changes):
    """정제 상품 1개 (금감원 신용대출). 바꿀 칸만 넘김"""
    product = {c: None for c in PRODUCT_COLS}
    product.update({
        "source": "FSS", "source_code": "0010001_P1_1", "loan_type": "CREDIT",
        "company_name": "가은행", "product_name": "가대출", "rate_min": 3.5, "rate_max": 7.25,
        "limit_amount": 5000, "term_max": 60, "raw_json": RAW_FSS, "base_date": date(2026, 11, 10),
        "tags": [{"tag_type": "TARGET", "tag_value": "직장인"}],
        "rates": [{"rate_kind": "CREDIT", "rate_key": "1", "rate_min": 3.5, "rate_max": 3.5, "rate_source": "DISCLOSED"}],
        "check_reasons": [],
    })
    product.update(changes)
    return product


def _existing(product_id=1, status="ON", **changes):
    """지금 상품 1개 (DB에서 읽은 모양: Decimal, datetime). 바꿀 칸(changes)은 DB 모양으로 바꾼 뒤 덮어씀"""
    current = _product()
    current.update({"product_id": product_id, "product_status": status,
                    "rate_min": Decimal("3.50"), "rate_max": Decimal("7.25"),
                    "base_date": datetime(2026, 11, 10, 0, 0)})
    current["rates"] = [{**r, "rate_min": Decimal("3.5"), "rate_max": Decimal("3.5")} for r in current["rates"]]
    del current["check_reasons"]
    current.update(changes)
    return current


def _kinfa(**changes):
    """정제 상품 1개 (서민). 바꿀 칸만 넘김"""
    defaults = {"source": "KINFA", "loan_type": "KINFA", "source_code": "101", "company_name": "가재단",
                "product_name": "햇살", "raw_json": json.dumps({"seq": "101"}), "rates": []}
    return _product(**{**defaults, **changes})


# ---------- norm, changed_fields ----------

def test_norm_DB_Decimal과_정제_float이_같은_값이면_같다():
    # Given
    db_value, cleaned_value = Decimal("3.50"), 3.5
    # When
    same = norm(db_value) == norm(cleaned_value)
    # Then
    assert same


def test_norm_DB_datetime과_정제_date가_같은_날이면_같다():
    # Given
    db_value, cleaned_value = datetime(2026, 11, 10, 0, 0), date(2026, 11, 10)
    # When
    same = norm(db_value) == norm(cleaned_value)
    # Then
    assert same


def test_changed_fields_같은_내용이면_빈_목록():
    # Given
    current, new = _existing(), _product()
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == []


def test_changed_fields_base_date만_다르면_변경_아님():
    # Given
    current, new = _existing(), _product(base_date=date(2026, 11, 19))
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == []


def test_changed_fields_raw_json_제출일만_다르면_변경_아님():
    # Given
    raw = json.dumps({"base": {"dcls_month": "202611", "fin_co_subm_day": "202611191200"}, "options": []})
    current, new = _existing(), _product(raw_json=raw)
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == []


def test_changed_fields_공시월이_바뀌면_dcls_month():
    # Given
    raw = json.dumps({"base": {"dcls_month": "202612"}, "options": []})
    current, new = _existing(), _product(raw_json=raw)
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == ["dcls_month"]


def test_changed_fields_금리와_한도가_바뀌면_그_칸_이름():
    # Given
    current, new = _existing(), _product(rate_min=3.0, limit_amount=3000)
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == ["rate_min", "limit_amount"]


def test_changed_fields_칩이_바뀌면_tags():
    # Given
    current = _existing()
    new = _product(tags=[{"tag_type": "TARGET", "tag_value": "청년/학생"}])
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == ["tags"]


def test_changed_fields_구간_금리가_바뀌면_rates():
    # Given
    current = _existing()
    new = _product(rates=[{"rate_kind": "CREDIT", "rate_key": "1", "rate_min": 3.9, "rate_max": 3.9,
                           "rate_source": "DISCLOSED"}])
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == ["rates"]


def test_changed_fields_서민은_공시월을_보지_않는다():
    # Given
    current = _existing(**{k: v for k, v in _kinfa().items() if k != "check_reasons"})
    new = _kinfa(raw_json=json.dumps({"seq": "101", "x": "y"}))
    # When
    fields = changed_fields(current, new)
    # Then
    assert fields == []


# ---------- match_products ----------

def test_match_products_열쇠가_같으면_맞춤():
    # Given
    existing, cleaned = [_existing()], [_product()]
    # When
    pairs, matched = match_products(existing, cleaned)
    # Then
    assert pairs[0][1]["product_id"] == 1 and matched == {1}


def test_match_products_서민_seq가_바뀌면_상품명과_기관으로_맞춤():
    # Given
    existing = [_existing(**{k: v for k, v in _kinfa().items() if k != "check_reasons"})]
    cleaned = [_kinfa(source_code="999")]
    # When
    pairs, matched = match_products(existing, cleaned)
    # Then
    assert pairs[0][1]["product_id"] == 1 and matched == {1}


def test_match_products_금감원은_이름이_같아도_열쇠가_다르면_맞추지_않는다():
    # Given
    existing, cleaned = [_existing()], [_product(source_code="0010001_P2_1")]
    # When
    pairs, matched = match_products(existing, cleaned)
    # Then
    assert pairs[0][1] is None and matched == set()


# ---------- compare ----------

def test_compare_같은_내용이면_항목_없음():
    # Given
    existing, cleaned = [_existing()], [_product()]
    # When
    items = compare(existing, cleaned, ["FSS"])
    # Then
    assert items == []


def test_compare_지금_없는_상품은_NEW_product_id_없음():
    # Given
    cleaned = [_product()]
    # When
    items = compare([], cleaned, ["FSS"])
    # Then
    assert [(i["diff_type"], i["product_id"]) for i in items] == [("NEW", None)]


def test_compare_값이_바뀌면_CHANGE_바뀐_칸():
    # Given
    existing, cleaned = [_existing()], [_product(rate_max=8.0)]
    # When
    items = compare(existing, cleaned, ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["changed_fields"], items[0]["product_id"]) == ("CHANGE", ["rate_max"], 1)


def test_compare_출처에서_빠진_게시_상품은_REMOVE():
    # Given
    existing = [_existing()]
    # When
    items = compare(existing, [], ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["product_id"], items[0]["after_data"]) == ("REMOVE", 1, None)


def test_compare_다시_게시한_상품이_종료일_지나_빠졌으면_REMOVE가_아니다():
    # Given
    existing = [_existing(disclose_end=None)]   # 관리자가 다시 게시해 종료일을 비운 상품
    expired = [_product(disclose_end=date(2026, 10, 31))]
    # When
    items = compare(existing, [], ["FSS"], expired, {1})
    # Then
    assert items == []


def test_compare_다시_게시한_뒤_종료일이_다시_채워진_상품은_종료일_지나_빠지면_REMOVE():
    # Given: 다시 게시했지만 그 뒤 반영으로 출처 종료일이 다시 들어감 (관리자 확인이 끝난 상태)
    existing = [_existing(disclose_end=datetime(2026, 10, 31))]
    expired = [_product(disclose_end=date(2026, 10, 31))]
    # When
    items = compare(existing, [], ["FSS"], expired, {1})
    # Then
    assert items[0]["diff_type"] == "REMOVE"


def test_compare_다시_게시한_적_없는_상품은_종료일_지나_빠지면_REMOVE():
    # Given
    existing = [_existing(disclose_end=None)]
    expired = [_product(disclose_end=date(2026, 10, 31))]
    # When
    items = compare(existing, [], ["FSS"], expired, set())
    # Then
    assert items[0]["diff_type"] == "REMOVE"


def test_compare_다시_게시한_상품도_출처에서_아예_빠지면_REMOVE():
    # Given
    existing = [_existing(disclose_end=None)]
    # When
    items = compare(existing, [], ["FSS"], [], {1})
    # Then
    assert items[0]["diff_type"] == "REMOVE"


def test_compare_실패한_출처의_상품은_REMOVE가_아니다():
    # Given
    existing = [_existing()]    # FSS 상품, 이번 수집은 KINFA만 성공
    # When
    items = compare(existing, [], ["KINFA"])
    # Then
    assert items == []


def test_compare_이미_판매_종료인_상품이_빠져도_REMOVE가_아니다():
    # Given
    existing = [_existing(status="CLOSED")]
    # When
    items = compare(existing, [], ["FSS"])
    # Then
    assert items == []


def test_compare_판매_종료_상품이_다시_오면_REOPEN():
    # Given
    existing, cleaned = [_existing(status="CLOSED")], [_product()]
    # When
    items = compare(existing, cleaned, ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["product_id"]) == ("REOPEN", 1)


def test_compare_숨긴_상품이_바뀌면_CHANGE_hidden_yn_Y():
    # Given
    existing, cleaned = [_existing(status="HIDDEN")], [_product(rate_max=8.0)]
    # When
    items = compare(existing, cleaned, ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["hidden_yn"]) == ("CHANGE", "Y")


def test_compare_확인_필요는_지금_상품이_있어도_CHECK_사유_포함():
    # Given
    existing, cleaned = [_existing()], [_product(rate_max=25.0, check_reasons=["RATE_OVER_20"])]
    # When
    items = compare(existing, cleaned, ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["product_id"], items[0]["check_reasons"]) == ("CHECK", 1, ["RATE_OVER_20"])


def test_compare_확인_필요_상품명_없음은_product_name_None():
    # Given
    cleaned = [_product(product_name=None, check_reasons=["NO_NAME"])]
    # When
    items = compare([], cleaned, ["FSS"])
    # Then
    assert (items[0]["diff_type"], items[0]["product_name"]) == ("CHECK", None)


def test_compare_after_data는_상품_칸과_칩_구간_금리():
    # Given
    cleaned = [_product()]
    # When
    item = compare([], cleaned, ["FSS"])[0]
    # Then
    assert set(item["after_data"]) == set(PRODUCT_COLS) | {"tags", "rates"}


# ---------- item_row, split_list, source_results ----------

def test_item_row_목록은_쉼표로_날짜는_응답_규칙과_같은_yyyy_MM_dd_HH_mm():
    # Given
    item = compare([_existing()], [_product(rate_max=8.0, limit_amount=1)], ["FSS"])[0]
    # When
    row = item_row(7, item)
    # Then
    assert (row["job_id"], row["changed_fields"], row["check_reasons"],
            json.loads(row["after_data"])["base_date"]) == (7, "rate_max,limit_amount", None, "2026-11-10 00:00")


def test_split_list_NULL은_빈_목록():
    # Given
    value = None
    # When
    result = split_list(value)
    # Then
    assert result == []


def test_source_results_실패한_출처는_count_0과_사유():
    # Given
    products = [_product(), _kinfa()]
    # When
    results = source_results(["KINFA", "FSS"], ["FSS"], {"KINFA": "ConnectTimeout"}, [products[0]])
    # Then
    assert results == [{"source": "KINFA", "success": False, "count": 0, "error": "ConnectTimeout"},
                       {"source": "FSS", "success": True, "count": 1, "error": None}]


# ---------- db_bank_names ----------

def test_db_bank_names_금감원_은행_권역_회사명만_서민은_뺀다():
    # Given
    savings = json.dumps({"base": {"top_fin_grp_no": "030300"}, "options": []})
    existing = [_existing(product_id=1, company_name="가은행"),
                _existing(product_id=2, company_name="나저축은행", raw_json=savings),
                _existing(**{**{k: v for k, v in _kinfa().items() if k != "check_reasons"}, "product_id": 3})]
    # When
    names = db_bank_names(existing)
    # Then
    assert names == {"가은행"}


# ---------- read_job (가짜 conn) ----------

class _Row:
    def __init__(self, **kw):
        self.__dict__.update(kw)


class _FakeConn:
    """
        호출 순서대로 정해진 행을 돌려줌 (read_job: SELECT_JOB, SELECT_ITEMS (멈춘 작업이면 그 사이에 LOCK_JOB_ROW, FAIL_STALE_JOB, SELECT_JOB) / read_latest_job: 그 앞에 LATEST_JOB_ID /
        read_item: 항목 행, 지금 상품 행 / start_job: LOCK, FAIL_STALE, COUNT_RUNNING, CONTENT_VERSION)
        정해 둔 값이 예외면 그 호출에서 예외를 냄 (표가 잠겨 있을 때)
    """

    def __init__(self, *results):
        self.results = list(results)
        self.params = []        # 호출마다 받은 값 (어느 작업 번호로 읽었는지 확인용)

    def execute(self, sql, params=None):
        self.params.append(params)
        result = self.results.pop(0)
        if isinstance(result, Exception):
            raise result
        return _FakeResult(result)


class _FakeResult:
    def __init__(self, rows):
        self.rows = rows

    def first(self):
        return self.rows

    def scalar(self):
        return self.rows

    def __iter__(self):
        return iter(self.rows)


def test_read_job_DONE_뒤_24시간_지났으면_EXPIRED로_보여_준다():
    # Given
    job = _Row(job_id=3, job_status="DONE", base_version=1, source_result='[{"source":"FSS"}]', expired=1, stale=0, created_at=None, finished_at=None)
    conn = _FakeConn(job, [])
    # When
    result = read_job(conn, 3)
    # Then
    assert (result["job_status"], result["source_results"]) == ("EXPIRED", [{"source": "FSS"}])


def test_read_job_항목의_쉼표_칸은_목록으로():
    # Given
    job = _Row(job_id=3, job_status="DONE", base_version=1, source_result=None, expired=0, stale=0, created_at=None, finished_at=None)
    item = _Row(item_id=1, diff_type="CHANGE", product_id=5, product_name="가대출", company_name="가은행",
                source="FSS", changed_fields="rate_max,tags", check_reasons=None, hidden_yn="N")
    conn = _FakeConn(job, [item])
    # When
    result = read_job(conn, 3)
    # Then
    assert (result["items"][0]["changed_fields"], result["items"][0]["check_reasons"]) == (["rate_max", "tags"], [])


def test_read_latest_job_작업이_하나도_없으면_None():
    # Given
    conn = _FakeConn(None)
    # When
    result = read_latest_job(conn)
    # Then
    assert result is None


def test_read_latest_job_가장_최근_작업_번호로_읽는다():
    # Given: 가장 최근 작업 7
    job = _Row(job_id=7, job_status="RUNNING", base_version=1, source_result=None, expired=0, stale=0, created_at=None, finished_at=None)
    conn = _FakeConn(7, job, [])
    # When
    read_latest_job(conn)
    # Then
    assert conn.params[1]["job_id"] == 7


def test_read_job_시작_시각과_끝난_시각을_담는다():
    # Given
    created, finished = datetime(2026, 11, 21, 13, 0), datetime(2026, 11, 21, 13, 2)
    job = _Row(job_id=3, job_status="DONE", base_version=1, source_result=None, expired=0, stale=0,
               created_at=created, finished_at=finished)
    conn = _FakeConn(job, [])
    # When
    result = read_job(conn, 3)
    # Then
    assert (result["created_at"], result["finished_at"]) == (created, finished)


def _stale_row():
    # 30분 넘은 RUNNING 작업 3
    return _Row(job_id=3, job_status="RUNNING", base_version=1, source_result=None, expired=0, stale=1,
                created_at=None, finished_at=None)


def _stale_conn():
    # 멈춘 작업 → 행 잠금 → FAILED로 바뀐 뒤 다시 읽은 행 → 항목 없음
    failed = _Row(job_id=3, job_status="FAILED", base_version=1, source_result=None, expired=0, stale=0,
                  created_at=None, finished_at=None)
    return _FakeConn(_stale_row(), None, None, failed, [])


def _locked_conn():
    # 멈춘 작업 → 반영 등이 표를 잠가 행 잠금이 ORA-00054 → 항목 없음
    busy = DBAPIError("SELECT ... FOR UPDATE NOWAIT", {}, Exception("ORA-00054: resource busy and acquire with NOWAIT"))
    return _FakeConn(_stale_row(), busy, [])


def test_read_job_30분_넘은_RUNNING은_FAILED로_보여_준다():
    # Given
    conn = _stale_conn()
    # When
    result = read_job(conn, 3)
    # Then
    assert result["job_status"] == "FAILED"


def test_read_job_30분_넘은_RUNNING은_그_작업을_FAILED로_바꾼다():
    # Given
    conn = _stale_conn()
    # When
    read_job(conn, 3)
    # Then: 세 번째 호출이 FAIL_STALE_JOB (작업 번호와 실패 사유)
    assert (conn.params[2]["job_id"], conn.params[2]["msg"]) == (3, STALE_MSG)


def test_read_job_표가_잠겨_있으면_기다리지_않고_FAILED로_보여_준다():
    # Given
    conn = _locked_conn()
    # When
    result = read_job(conn, 3)
    # Then
    assert result["job_status"] == "FAILED"


def test_read_job_표가_잠겨_있으면_UPDATE하지_않는다():
    # Given
    conn = _locked_conn()
    # When
    read_job(conn, 3)
    # Then: SELECT_JOB, LOCK_JOB_ROW(실패), SELECT_ITEMS만
    assert len(conn.params) == 3


def test_read_job_잠금이_아닌_DB_오류는_그대로_낸다():
    # Given: 행 잠금에서 다른 오류
    other = DBAPIError("SELECT ... FOR UPDATE NOWAIT", {}, Exception("ORA-03113: end-of-file on communication channel"))
    conn = _FakeConn(_stale_row(), other)
    # When, Then
    with pytest.raises(DBAPIError):
        read_job(conn, 3)


def test_read_job_진행_중인_작업은_바꾸지_않는다():
    # Given: 30분 안 된 RUNNING
    job = _Row(job_id=3, job_status="RUNNING", base_version=1, source_result=None, expired=0, stale=0,
               created_at=None, finished_at=None)
    conn = _FakeConn(job, [])
    # When
    read_job(conn, 3)
    # Then: SELECT_JOB, SELECT_ITEMS만 (UPDATE 없음)
    assert len(conn.params) == 2


# ---------- read_item (가짜 conn: SELECT_ITEM, 지금 상품이 있으면 SELECT_ONE_PRODUCT, 칩, 금리 순서) ----------

def _item_row(diff_type="CHANGE", product_id=1, changed="rate_min", after=None):
    """import_item 행 1개 (after_data는 저장된 JSON 글)"""
    return _Row(item_id=9, diff_type=diff_type, product_id=product_id, changed_fields=changed,
                after_data=to_json(after_data(after)) if after is not None else None)


def _current_rows(**changes):
    """지금 상품 읽기 결과 3개: 상품 행, 칩 행 목록, 금리 행 목록"""
    current = _existing(**changes)
    product = _Row(**{c: current[c] for c in PRODUCT_COLS})
    tags = [_Row(**t) for t in current["tags"]]
    rates = [_Row(**r) for r in current["rates"]]
    return product, tags, rates


def test_read_item_항목_행이_없으면_None():
    # Given
    conn = _FakeConn(None)
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert result is None


def test_read_item_신규는_지금_값이_없다():
    # Given
    conn = _FakeConn(_item_row("NEW", None, None, _product()))
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert result["before"] is None


def test_read_item_판매_종료는_반영할_값이_없다():
    # Given
    conn = _FakeConn(_item_row("REMOVE", 1, None, None), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert result["after"] is None


def test_read_item_지금_값에_원문_raw_json은_보내지_않는다():
    # Given
    conn = _FakeConn(_item_row(after=_product(rate_min=3.9)), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert "raw_json" not in result["before"]


def test_read_item_반영할_값에_원문_raw_json은_보내지_않는다():
    # Given
    conn = _FakeConn(_item_row(after=_product(rate_min=3.9)), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert "raw_json" not in result["after"]


def test_read_item_지금_값의_DB_Decimal은_숫자로_바꾼다():
    # Given: DB rate_min Decimal("3.50")
    conn = _FakeConn(_item_row(after=_product(rate_min=3.9)), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then: 값만 비교하면 Decimal("3.50") == 3.5도 참이라 타입을 봄
    assert type(result["before"]["rate_min"]) is float


def test_read_item_금감원_상품은_공시월을_원문에서_꺼내_담는다():
    # Given
    conn = _FakeConn(_item_row(after=_product()), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert result["after"]["dcls_month"] == "202611"


def test_read_item_바뀐_칸은_쉼표를_나눠_목록으로():
    # Given
    conn = _FakeConn(_item_row(changed="rate_min,tags", after=_product()), *_current_rows())
    # When
    result = read_item(conn, 3, 9)
    # Then
    assert result["changed_fields"] == ["rate_min", "tags"]


# ---------- start_job (가짜 conn: LOCK, FAIL_STALE, COUNT_RUNNING, CONTENT_VERSION 순서) ----------

def test_start_job_첫_적재_전이면_NOT_INITIALIZED():
    # Given: 진행 중 0개, 이력 없음
    conn = _FakeConn(None, None, 0, None)
    # When
    try:
        start_job(conn, ["KINFA"], 1)
        detail = None
    except JobConflict as e:
        detail = e.detail
    # Then
    assert detail == "NOT_INITIALIZED"


def test_start_job_진행_중_작업이_있으면_IMPORT_RUNNING():
    # Given
    conn = _FakeConn(None, None, 1)
    # When
    try:
        start_job(conn, ["KINFA"], 1)
        detail = None
    except JobConflict as e:
        detail = e.detail
    # Then
    assert detail == "IMPORT_RUNNING"
