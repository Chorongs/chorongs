"""환경 설정 (B12, B14)"""
import os

# 설정되지 않으면 서버가 시작되지 않도록 함 (KeyError, 기본값 없음)
FASTAPI_TOKEN = os.environ["FASTAPI_TOKEN"]
# 빈 값도 없는 것으로 봄 (비어 있으면 'Bearer '만 보내도 인증을 통과함)
if not FASTAPI_TOKEN.strip():
    raise RuntimeError("FASTAPI_TOKEN 환경변수가 비어 있음")
