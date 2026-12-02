"""FastAPI 주소 (main.py) 테스트: 토큰 검사(B14)와 진단 점수 요청 검사(422)
main.py는 불러올 때 FASTAPI_TOKEN, DB 접속 환경변수를 읽으므로 시험용 가짜 값을 먼저 넣고 불러옴
DB 값은 셸에 실제 값이 있어도 덮어씀: 토큰 검사가 고장 나도 테스트가 실제 DB에 닿지 않게
(.invalid 주소는 어디로도 연결되지 않음. 덮어쓴 값은 pytest 실행 안에서만 쓰임)
"""
import os

os.environ["FASTAPI_TOKEN"] = "test-token"
os.environ["DB_URL"] = "jdbc:oracle:thin:@test-host.invalid:1521:test"
os.environ["DB_USERNAME"] = "test"
os.environ["DB_PASSWORD"] = "test"

import pytest
from fastapi.testclient import TestClient

from app.config import FASTAPI_TOKEN
from app.main import app

client = TestClient(app)
AUTH = {"Authorization": f"Bearer {FASTAPI_TOKEN}"}

# /health 말고 토큰이 필요한 주소 전부
PROTECTED = [
    ("post", "/imports"),
    ("get", "/imports/latest"),
    ("get", "/imports/1"),
    ("get", "/imports/1/items/1"),
    ("get", "/products/1"),
    ("post", "/imports/1/publish"),
    ("post", "/catalog/rollback"),
    ("post", "/credit/score"),
]


def _answers(**changes):
    """문항 1~10 답 (기본: 모두 1번 보기, 문항 5는 빈 목록) + 바꿀 답"""
    answers = {no: [1] for no in range(1, 11)}
    answers[5] = []
    for key, choices in changes.items():
        answers[int(key[1:])] = choices
    return {"answers": [{"question_no": no, "choices": choices} for no, choices in answers.items()]}


def test_health는_토큰_없이_200():
    # Given
    headers = {}
    # When
    response = client.get("/health", headers=headers)
    # Then
    assert response.status_code == 200


def test_health는_status_ok를_돌려준다():
    # Given
    headers = {}
    # When
    response = client.get("/health", headers=headers)
    # Then
    assert response.json() == {"status": "ok"}


@pytest.mark.parametrize("method, url", PROTECTED)
def test_토큰_없이_부르면_401(method, url):
    # Given
    headers = {}
    # When
    response = client.request(method, url, headers=headers)
    # Then
    assert response.status_code == 401


@pytest.mark.parametrize("method, url", PROTECTED)
def test_틀린_토큰으로_부르면_401(method, url):
    # Given
    headers = {"Authorization": "Bearer wrong-token"}
    # When
    response = client.request(method, url, headers=headers)
    # Then
    assert response.status_code == 401


def test_credit_score_맞는_답이면_200():
    # Given
    body = _answers()
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 200


def test_credit_score_점수는_1부터_1000_사이():
    # Given
    body = _answers()
    # When
    score = client.post("/credit/score", json=body, headers=AUTH).json()["score"]
    # Then
    assert 1 <= score <= 1000


def test_credit_score_문항별_점수는_10개():
    # Given
    body = _answers()
    # When
    items = client.post("/credit/score", json=body, headers=AUTH).json()["item_scores"]
    # Then
    assert [item["question_no"] for item in items] == list(range(1, 11))


def test_credit_score_같은_문항이_두_번이면_422():
    # Given
    body = _answers()
    body["answers"][4] = {"question_no": 1, "choices": [1]}     # 문항 5(없어도 되는 답) 자리를 문항 1로: 중복 검사만 걸림
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


def test_credit_score_정해진_보기_번호가_아니면_422():
    # Given
    body = _answers(Q1=[99])
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


def test_credit_score_보기를_두_개_고르면_422():
    # Given
    body = _answers(Q1=[1, 2])
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


@pytest.mark.parametrize("question_no", [0, 11])
def test_credit_score_문항_번호가_1부터_10이_아니면_422(question_no):
    # Given
    body = _answers()
    body["answers"][4]["question_no"] = question_no     # 문항 5 자리만 바꿈: 점수 계산은 통과하고 스키마 범위만 걸림
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


def test_credit_score_답이_없으면_422():
    # Given
    body = {"answers": []}      # 스키마 개수 검사와 점수 계산(문항 1 없음)이 둘 다 막음
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


def test_credit_score_답이_11개면_422():
    # Given
    body = _answers()
    body["answers"].append({"question_no": 1, "choices": [1]})     # 스키마 개수 검사와 중복 검사가 둘 다 막음
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.status_code == 422


def test_credit_score_점수_계산_오류_응답에_답_값을_넣지_않는다():
    # Given
    body = _answers(Q1=[99])
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert "99" not in response.text


def test_credit_score_스키마_오류_응답에_보낸_값을_넣지_않는다():
    # Given
    body = _answers()
    body["answers"][4]["question_no"] = 11      # 스키마 범위 오류 (FastAPI 기본 응답이면 보낸 답 목록이 input에 담김)
    # When
    response = client.post("/credit/score", json=body, headers=AUTH)
    # Then
    assert response.json() == {"detail": "요청 형식이 맞지 않음"}
