<p align="center">
  <img src="../frontend/src/assets/images/logo_avatar.jpg" alt="캐링 로고" width="120">
  <img src="../frontend/src/assets/images/linky_recommend.png" alt="활짝 웃는 링키" width="120">
</p>

# ml
> 캐링 데이터 처리 (FastAPI + Python)

---

## 역할
- 상품 데이터: 서민금융진흥원, 금융감독원 오픈 API 원본 수집 → 정제 → 바뀐 상품 비교 → 반영, 되돌리기
- 신용 셀프 진단 점수: 문항 답을 받아 보기별 점수표로 점수 계산
- 진단 모델 학습: `data/ipynb/` 노트북으로 학습, 평가해 보기별 점수표(`app/artifacts/credit_score_table.json`)를 만듦
- 도움말 적재: 도움말 CSV를 검사해 DB(`help_content`)에 넣음
- 화면이 직접 부르지 않는다. Spring Boot(backend)만 토큰을 붙여 부른다. (화면 → Spring Boot → FastAPI)

## 사용 기술
`requirements.txt`
- fastapi[standard] : API 서버
- pandas : CSV 읽기, 정제
- scikit-learn : 진단 모델 학습 (노트북)
- requests : 외부 API 수집
- sqlalchemy, oracledb : Oracle 접속
- pytest : 테스트

## 폴더 구조
```
ml/
├─ requirements.txt     파이썬 라이브러리 목록
├─ app/                 FastAPI 소스 (테스트는 같은 폴더에 test_이름.py)
│   ├─ main.py          앱, 주소 9개
│   ├─ collect.py       외부 API 원본을 그대로 data/csv/에 저장
│   ├─ clean.py         상품 정제
│   ├─ imports.py       갱신 작업, 같은 상품 맞추기, 비교, 반영 대기 저장, 미리 보기
│   ├─ publish.py       반영, 되돌리기
│   ├─ credit.py        진단 보기 정의, 점수 계산
│   ├─ schemas.py       요청, 응답 칸 (pydantic)
│   ├─ security.py      Bearer 토큰 검사
│   ├─ config.py        환경변수 읽기
│   ├─ load.py          빈 DB 첫 적재
│   ├─ help_load.py     도움말 CSV 검사, 적재
│   └─ artifacts/       단어표 tag_words.json, 보기별 점수표 credit_score_table.json
└─ data/
    ├─ csv/             외부 API 원본, 학습용 CSV, 도움말 CSV (GitHub에 안 올림)
    ├─ ipynb/           정제 검증, 진단 모델 학습, 평가, 예상 금리, 도움말 확인 노트북
    └─ model/           진단 모델 학습 기록 (GitHub에 안 올림)
```

## API 주소
`/health` 말고는 모두 `Authorization: Bearer {FASTAPI_TOKEN}`이 있어야 한다.

| 방식 | 주소 | 하는 일 |
| --- | --- | --- |
| GET | `/health` | 서버 확인 (`{"status":"ok"}`) |
| POST | `/imports` | 상품 갱신 시작 (수집, 정제, 비교는 응답 뒤 이어서) |
| GET | `/imports/latest` | 가장 최근 갱신 작업의 진행 상태 |
| GET | `/imports/{job_id}` | 진행 상태, 바뀐 상품 목록 |
| GET | `/imports/{job_id}/items/{item_id}` | 바뀐 상품 1개 미리 보기 |
| GET | `/products/{product_id}` | 지금 상품 1개 전체 값 |
| POST | `/imports/{job_id}/publish` | 고른 항목 반영 → 새 버전 |
| POST | `/catalog/rollback` | 고른 이력 시점으로 되돌리기 → 새 버전 |
| POST | `/credit/score` | 진단 문항 답 → 점수 |

내 PC에서 서버를 켠 뒤 `http://localhost:8000/docs`에서 주소와 요청 칸을 볼 수 있다.

## 시작하기 (내 PC)

**1. 가상환경 만들기, 라이브러리 설치** (ml 폴더에서, 최초 1회)
```bash
python --version                  # 3.11.x 확인
python -m venv .venv              # 가상환경 만들기
.venv\Scripts\activate            # 가상환경 켜기 (프롬프트 앞에 (.venv))
pip install -r requirements.txt   # 라이브러리 설치
```
가상환경 끄기: `.venv\Scripts\deactivate.bat`

**2. 환경 변수**
`.env.example`에 적힌 이름으로 PC 환경변수를 넣는다. 값은 파일에 쓰지 않는다.

| 이름 | 쓰는 곳 |
| --- | --- |
| `FASTAPI_TOKEN` | Spring이 보내는 토큰 검사 (backend와 같은 값, 비어 있으면 서버가 시작되지 않음) |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Oracle 접속 (backend와 같은 값, JDBC 형식 주소) |
| `KINFA_API_KEY` | 서민금융진흥원 API 키 (수집) |
| `FSS_API_KEY` | 금융감독원 API 키 (수집) |

**3. 서버 실행**
```bash
fastapi dev app/main.py   # http://localhost:8000
```
`FASTAPI_TOKEN`, DB 환경변수나 `app/artifacts/credit_score_table.json`이 없으면 서버가 시작되지 않는다.

**서버 종료**
`ctrl` + `C`

## 테스트
```bash
pytest   # ml 폴더에서, 가상환경을 켠 상태로
```
- `ModuleNotFoundError`가 나면 `python -m pytest`로 실행한다.
- 테스트 파일은 대상과 같은 `app/` 폴더에 `test_이름.py`로 둔다. 테스트 하나에 확인 하나, 본문은 `Given`, `When`, `Then` 주석으로 나눈다.
- PR 올리기 전에 `pytest`가 통과해야 한다.

## 상품 첫 적재 (빈 DB, 한 번만)
ml 폴더에서 가상환경을 켜고 실행한다. `--check`는 DB를 바꾸지 않고 넣을 건수만 보여 준다.
```bash
python -m app.collect             # 외부 API 원본을 data/csv/에 저장
python -m app.load --check        # 접속, 빈 표, 넣을 건수 확인
python -m app.load                # 상품 첫 적재 (상품 표가 비어 있을 때만)
```
첫 적재 뒤 상품 갱신은 관리자 화면의 [최신 상품 갱신하기]로 한다.

## 도움말 적재 (엑셀 → CSV → DB)
도움말(FAQ, 용어, TIP)은 사람이 엑셀로 관리한다. 처음 넣을 때와 엑셀을 고칠 때마다 아래 순서로 다시 적재한다.

1. 도움말 원본 엑셀(시트 FAQ, TERM, TIP)을 고친다. 엑셀은 팀 공용 드라이브에 두고 GitHub에 올리지 않는다.
2. 시트마다 CSV(UTF-8)로 저장해 `data/csv/`에 넣는다. (`help_faq.csv`, `help_term.csv`, `help_tip.csv`, GitHub에 안 올림)
3. ml 폴더에서 가상환경을 켜고 적재한다.
   ```bash
   python -m app.help_load --check   # 검사 + 추가, 덮어쓰기, 삭제 건수 (DB 안 바꿈)
   python -m app.help_load           # 실제 적재
   ```
4. Spring 서버를 다시 시작한다. (도움말은 서버 메모리 캐시에 있어서, 다시 시작해야 화면에 보임)
5. 화면의 FAQ, 용어, TIP 개수가 엑셀 행 수와 같은지 확인한다.

- 검사에 하나라도 걸리면 DB에 접속하지 않고 멈춘다. (번호 중복, 필수 칸 빔, 길이 초과 등)
- 분류, 키워드 표기는 `data/ipynb/06_도움말_적재.ipynb`로 눈으로 확인한다.
- 같은 종류와 번호(`HELP_NO`)의 행을 찾아 덮어쓰고, 엑셀에 없는 번호는 지운다. 그래서 번호는 바꾸거나 다시 쓰지 않는다. (새 행은 그 시트의 가장 큰 번호 + 1)
- DB를 직접 고치지 않는다. 다음 적재 때 엑셀 내용으로 덮어써진다.

## 배포 (AWS EC2 + Docker)
Spring Boot, Oracle XE와 같은 EC2에서 Docker 컨테이너로 돈다. Spring Boot만 FastAPI를 부른다.

1. PC에서 `pytest`가 통과하는지 확인한다.
2. ml 소스(`app/`, `requirements.txt`)를 scp로 EC2에 보낸다. (`app/artifacts/`의 점수표, 단어표 포함)
   - 컨테이너 안에 `data/csv/` 폴더가 있어야 한다. 상품 갱신 때 외부 API 원본을 여기에 저장하는데, 코드가 폴더를 만들지 않는다.
3. EC2에서 `docker build`로 이미지를 만들고 컨테이너를 실행한다. (이미지 저장소는 쓰지 않음)
4. 환경변수는 컨테이너에 넣는다. 이름은 위 "환경 변수" 표와 같다.
   - `FASTAPI_TOKEN`: Spring Boot 컨테이너와 같은 값
   - `DB_URL`: EC2 안 Oracle XE 컨테이너
5. Spring Boot 컨테이너의 `FASTAPI_BASE_URL`이 이 컨테이너를 가리키는지 확인한다.

## 참고
- 요청 본문은 pydantic 스키마로 검사하고, 어긋나면 422로 응답한다.
- 진단 문항 답과 점수는 로그에 남기지 않는다.
- CSV, 학습 결과(`data/csv/`, `data/model/`)는 GitHub에 올리지 않는다. 노트북은 원본 행 값이 보이는 출력을 지우고 올린다.
- `.env` 파일과 `.venv/`는 GitHub에 올리지 않는다.
