"""
    캐링 데이터 처리 FastAPI 앱 (EXT-05)

    - GET  /health                    : 인증 없음
    - POST /imports                   : 갱신 시작 ([최신 상품 갱신하기], 외부 API는 이때만) → 작업 번호 바로 응답, 수집, 정제, 비교는 응답 뒤 이어서 (ADMIN-04, EXT-01, 02)
    - GET  /imports/latest            : 가장 최근 작업의 진행 상태 (화면을 다시 열었을 때 이어서 보기, 없으면 404)
    - GET  /imports/{job_id}          : 진행 상태, 기준 버전, 출처별 결과, 바뀐 상품 목록
    - GET  /imports/{job_id}/items/{item_id} : 바뀐 상품 1개 미리 보기 (지금 값, 반영할 값)
    - GET  /products/{product_id}     : 지금 상품 1개 전체 값 (미리 보기와 같은 모양, 숨김 상품 포함. 관리자 신고 상품 확인)
    - POST /imports/{job_id}/publish  : 고른 항목 반영 → 새 버전 (ADMIN-04)
    - POST /catalog/rollback          : 되돌리기 → 새 버전 (ADMIN-05)
    - POST /credit/score              : 진단 문항 답 → 점수, 문항별 점수 (CREDIT-01). 답과 점수는 로그 금지 (B8)
    /health 말고는 모두 Bearer 토큰 (B14)
    409 detail: IMPORT_RUNNING / IMPORT_EXPIRED / VERSION_CONFLICT / NOTHING_TO_ROLLBACK / NOT_INITIALIZED (첫 적재 전), 422 detail: NOT_PUBLISHABLE,
    404 detail: JOB_NOT_FOUND / ITEM_NOT_FOUND / PRODUCT_NOT_FOUND / HISTORY_NOT_FOUND (Spring FastApiClient가 ErrorCode로 바꿈)

    실행: ml 폴더에서  fastapi dev app/main.py
"""
import logging
from typing import Any

from fastapi import BackgroundTasks, Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.credit import load_score_table, score_answers
from app.imports import (JobConflict, NotFound, NotPublishable, SOURCE_ORDER, preview_data, read_current_product,
                         read_item, read_job, read_latest_job, run_import, start_job)
from app.load import make_engine
from app.publish import publish, rollback
from app.schemas import (ImportItemDetailResponse, ImportStartRequest, ImportStartResponse, ImportStatusResponse,
                         ItemScore, PublishRequest, RollbackRequest, ScoreRequest, ScoreResponse, VersionResponse)
from app.security import verify_token

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

app = FastAPI(title="캐링 데이터 처리 API")

SCORE_TABLE = load_score_table()      # 진단 점수표 (03 노트북이 만듦). 없으면 서버가 시작되지 않음
ENGINE = make_engine()                # DB 접속 (환경변수 DB_URL, DB_USERNAME, DB_PASSWORD 없으면 서버가 시작되지 않음)


# ---------- 오류 → 상태 코드 (detail은 Spring이 ErrorCode로 바꾸는 코드 값) ----------

@app.exception_handler(JobConflict)
def job_conflict(request: Request, exc: JobConflict):
    return JSONResponse(status_code=409, content={"detail": exc.detail})


@app.exception_handler(NotPublishable)
def not_publishable(request: Request, exc: NotPublishable):
    return JSONResponse(status_code=422, content={"detail": "NOT_PUBLISHABLE"})


@app.exception_handler(NotFound)
def not_found(request: Request, exc: NotFound):
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(RequestValidationError)
def invalid_request(request: Request, exc: RequestValidationError):
    """요청 본문 검사 실패: FastAPI 기본 응답은 보낸 값(input)을 그대로 담아 진단 답이 응답에 남음 → 값 없이 422 (B8)"""
    return JSONResponse(status_code=422, content={"detail": "요청 형식이 맞지 않음"})


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- 상품 갱신, 최근 작업, 항목 미리 보기, 상품 전체 값, 반영, 되돌리기 ----------

@app.post("/imports", response_model=ImportStartResponse, dependencies=[Depends(verify_token)])
def start_import(body: ImportStartRequest, background_tasks: BackgroundTasks):
    """
        작업 1행(RUNNING)을 만들고 번호를 바로 돌려줌. 진행 중 작업이 있으면 409 IMPORT_RUNNING, 첫 적재 전이면 409 NOT_INITIALIZED
        수집, 정제, 비교(run_import)는 응답을 보낸 뒤 같은 서버에서 이어서 함 (BackgroundTasks)
    """
    sources = [s for s in SOURCE_ORDER if s in body.sources]    # 같은 출처 중복 제거 + 'KINFA,FSS' 순서
    with ENGINE.begin() as conn:
        job_id = start_job(conn, sources, body.admin_id)
    background_tasks.add_task(run_import, ENGINE, job_id, sources)
    logger.info("갱신 작업 %d 시작: %s", job_id, ",".join(sources))
    return ImportStartResponse(job_id=job_id)


# /imports/{job_id}보다 위에 둠 (아래에 두면 'latest'를 작업 번호로 읽어 422)
@app.get("/imports/latest", response_model=ImportStatusResponse, dependencies=[Depends(verify_token)])
def get_latest_import():
    """가장 최근 작업의 진행 상태 (로그아웃, 새로 고침 뒤에도 진행 확인이나 반영을 이어서 함). 작업이 없으면 404"""
    with ENGINE.begin() as conn:    # 멈춘 작업을 FAILED로 바꾸면 커밋 (read_job)
        job = read_latest_job(conn)
    if job is None:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    return job


@app.get("/imports/{job_id}", response_model=ImportStatusResponse, dependencies=[Depends(verify_token)])
def get_import(job_id: int):
    """진행 상태 (화면이 1초마다 Spring을 거쳐 물음). 없는 작업은 404"""
    with ENGINE.begin() as conn:    # 멈춘 작업을 FAILED로 바꾸면 커밋 (read_job)
        job = read_job(conn, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="JOB_NOT_FOUND")
    return job


@app.get("/imports/{job_id}/items/{item_id}", response_model=ImportItemDetailResponse,
         dependencies=[Depends(verify_token)])
def get_import_item(job_id: int, item_id: int):
    """바뀐 상품 1개 미리 보기 (화면에서 [미리 보기]를 누를 때만). 이 작업에 없는 항목은 404"""
    with ENGINE.connect() as conn:
        item = read_item(conn, job_id, item_id)
    if item is None:
        raise HTTPException(status_code=404, detail="ITEM_NOT_FOUND")
    return item


@app.get("/products/{product_id}", response_model=dict[str, Any], dependencies=[Depends(verify_token)])
def get_product(product_id: int):
    """지금 상품 1개 전체 값 (미리 보기 before와 같은 모양, 상태와 관계없이). 없는 상품은 404"""
    with ENGINE.connect() as conn:
        product = read_current_product(conn, product_id)
    if product is None:
        raise HTTPException(status_code=404, detail="PRODUCT_NOT_FOUND")
    return preview_data(product)


@app.post("/imports/{job_id}/publish", response_model=VersionResponse, dependencies=[Depends(verify_token)])
def publish_import(job_id: int, body: PublishRequest):
    """고른 항목만 한 트랜잭션으로 반영 → 새 버전. 409 IMPORT_EXPIRED, VERSION_CONFLICT / 422 NOT_PUBLISHABLE"""
    version = publish(ENGINE, job_id, body.item_ids, body.base_version, body.admin_id)
    return VersionResponse(version=version)


@app.post("/catalog/rollback", response_model=VersionResponse, dependencies=[Depends(verify_token)])
def rollback_catalog(body: RollbackRequest):
    """고른 이력 시점으로 되돌리기 → 새 버전. 409 VERSION_CONFLICT, NOTHING_TO_ROLLBACK / 404 없는 이력"""
    version = rollback(ENGINE, body.history_id, body.base_version, body.admin_id)
    return VersionResponse(version=version)


# ---------- 신용 진단 점수 ----------

@app.post("/credit/score", response_model=ScoreResponse, dependencies=[Depends(verify_token)])
def credit_score(body: ScoreRequest):
    """
        진단 문항 답 → 점수표로 점수 (구간은 Spring이 정함, CREDIT-01)
        같은 문항이 두 번이거나 정해진 보기 번호가 아니면 422 (답 값은 응답, 로그에 넣지 않음, B8)
    """
    answers = {item.question_no: item.choices for item in body.answers}
    if len(answers) != len(body.answers):
        raise HTTPException(status_code=422, detail="같은 문항 번호가 두 번 있음")
    try:
        score, items = score_answers(SCORE_TABLE, answers)
    except ValueError:
        raise HTTPException(status_code=422, detail="문항 답이 정해진 보기 번호가 아님") from None

    return ScoreResponse(score=score,
                         item_scores=[ItemScore(question_no=no, score=points) for no, points in items.items()])
