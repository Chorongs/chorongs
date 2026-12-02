"""Bearer 토큰 검사 (security.py, B14) 테스트
config.py가 불러올 때 FASTAPI_TOKEN을 읽으므로, 시험용 가짜 값을 먼저 넣고 불러옴 (실제 토큰 아님, pytest 실행 안에서만 쓰임)
"""
import importlib
import os

os.environ["FASTAPI_TOKEN"] = "test-token"

import pytest
from fastapi import HTTPException

import app.config
from app.config import FASTAPI_TOKEN
from app.security import verify_token


def _status_of(authorization):
    """verify_token이 막으면 그 상태 코드, 통과하면 None"""
    try:
        verify_token(authorization)
    except HTTPException as e:
        return e.status_code
    return None


def test_verify_token_헤더가_없으면_401():
    # Given
    authorization = None
    # When
    status = _status_of(authorization)
    # Then
    assert status == 401


def test_verify_token_틀린_토큰이면_401():
    # Given
    authorization = f"Bearer {FASTAPI_TOKEN}x"
    # When
    status = _status_of(authorization)
    # Then
    assert status == 401


def test_verify_token_Bearer_없이_토큰만_보내면_401():
    # Given
    authorization = FASTAPI_TOKEN
    # When
    status = _status_of(authorization)
    # Then
    assert status == 401


def test_verify_token_Bearer_뒤가_비어_있으면_401():
    # Given
    authorization = "Bearer "
    # When
    status = _status_of(authorization)
    # Then
    assert status == 401


def test_verify_token_맞는_토큰이면_통과():
    # Given
    authorization = f"Bearer {FASTAPI_TOKEN}"
    # When
    status = _status_of(authorization)
    # Then
    assert status is None


@pytest.mark.parametrize("value", ["", "   "])
def test_config_FASTAPI_TOKEN이_비어_있으면_시작하지_않는다(monkeypatch, value):
    # Given
    monkeypatch.setenv("FASTAPI_TOKEN", value)
    # When
    try:
        importlib.reload(app.config)
        failed = False
    except RuntimeError:
        failed = True
    finally:
        monkeypatch.undo()
        importlib.reload(app.config)
    # Then
    assert failed
