<p align="center">
  <img src="frontend/src/assets/images/logo_slogan.png" alt="캐링 로고: 대출, 더 쉽게 연결되다" width="320">
  <img src="frontend/src/assets/images/linky.png" alt="캐링 캐릭터 링키" width="140">
</p>

# 캐링 (CashLink)

**대출, 더 쉽게 연결되다**

> 간결, 간편, 쉬운 정보! 대출, 더 이상 어렵지 않다!

대출이 처음인 사람도 쉽게 대출 정보를 찾고 비교할 수 있는 **입문용 대출 정보 포털**.
대출 상품을 판매하거나 신청, 심사를 받지 않는 순수 정보 사이트.

- 수행 기간: 2026.10.12 ~ 2026.12.07
- 상품 데이터: 서민금융진흥원 대출상품한눈에, 금융감독원 금융상품통합비교공시 오픈 API

<br>

## 주요 기능

| 기능 | 설명 |
| --- | --- |
| 맞춤 추천 | 용도, 금액, 신용 구간 등을 단계별로 입력하면 맞는 대출 상품과 추천 근거를 보여 줌 |
| 상품 찾기 | 키워드 간편 검색, 조건 상세 검색 |
| 상품 비교 | 두 상품을 골라 카드와 비교표로 나란히 비교 |
| 랭킹 | 금리, 한도, 기간, 인기순 대출 상품 순위 |
| 계산기 | 대출 이자, 갈아타기, DSR, 내 집 대출한도, 상환능력 기반 대출 |
| 신용 셀프 진단 | 문항 선택으로 신용 점수 구간 진단 (학습으로 만든 보기별 점수표) |
| 소비 습관 | 상황별 소비 습관 추천 |
| 도움말 | 대출 용어, FAQ, 금융 팁 |
| 회원 (MY) | 카카오, 네이버 소셜 로그인 / 찜, 최근 본 상품, 검색, 비교, 추천, 계산 기록 |
| 상품 신고 | 잘못된 상품 정보 신고 (회원) |
| 관리자 | 상품 수집, 정제 반영, 신고 처리 |

<br>

## 기술 스택

| 구분 | 사용 |
| --- | --- |
| Frontend | React (Vite), JavaScript, react-router-dom, zustand, axios, styled-components |
| Backend | Java 17, Spring Boot 4, Spring Data JPA, Spring Security, OAuth2 Client(카카오, 네이버), Validation, Maven |
| Data / Model | Python 3.11, FastAPI, pandas, scikit-learn |
| DB | Oracle 21c XE |
| 협업 | Git, GitHub, Jira, Discord |

<br>

## 폴더 구조

```
chorongs/
├─ .github/                 Code Owners, CI (GitHub Actions)
├─ db/                      테이블 생성 SQL (schema.sql)
├─ ml/
│   ├─ requirements.txt     파이썬 라이브러리 목록
│   ├─ app/                 FastAPI (상품 수집, 정제, 검증 + 신용 진단 점수 API, 보기별 점수표)
│   └─ data/
│       ├─ csv/             원본, 학습용, 도움말 CSV (GitHub에 안 올림)
│       ├─ ipynb/           정제 검증, 모델 학습 노트북
│       └─ model/           진단 모델 학습 결과 (점수표는 ml/app/, GitHub에 안 올림)
├─ backend/                 Spring Boot
│   └─ src/main/java/chorong/
│       ├─ common/          config, dto, exception, interceptor, util, client
│       ├─ member/          회원, 소셜 로그인
│       ├─ wish/            찜
│       ├─ history/         최근 본, 최근 검색, 비교 내역
│       ├─ product/         상품 상세, 비교용 조회
│       ├─ search/          상품 찾기
│       ├─ recommend/       맞춤 추천
│       ├─ ranking/         랭킹
│       ├─ calculator/      계산 기록
│       ├─ credit/          신용 셀프 진단
│       ├─ help/            도움말
│       ├─ report/          상품 신고
│       └─ admin/           관리자 (batch/ 포함)
└─ frontend/                React (Vite)
    ├─ public/
    └─ src/
        ├─ api/             서버 요청 함수 (axios)
        ├─ store/           공용 상태 (zustand)
        ├─ styles/          GlobalStyle, 공통 스타일
        ├─ constants/       상수
        ├─ utils/           공통 함수
        ├─ assets/          icons/, images/
        ├─ components/      layout, ui, common, 기능별 폴더
        └─ pages/           주소 하나당 페이지 하나 (admin/ 관리자)
```

backend 기능 폴더 안 모양

```
{기능}/
├─ controller/
├─ dto/
├─ entity/       (search, ranking은 없음)
├─ repository/   (search, ranking은 없음)
└─ service/
```

<br>

## 폴더별 안내

역할, 구조, 실행, 테스트 방법은 폴더마다 README에 있다.

| 폴더 | 내용 | 주소 |
| --- | --- | --- |
| [frontend](frontend/README.md) | React 화면 | http://localhost:5173 |
| [backend](backend/README.md) | Spring Boot 서버 | http://localhost:8797 |
| [ml](ml/README.md) | FastAPI 데이터 처리 | http://localhost:8000 |

호출 순서: 화면 → Spring Boot → FastAPI (화면이 FastAPI를 직접 부르지 않음)

<br>

## 실행 방법

1. DB: Oracle 21c XE에서 `db/schema.sql` 실행
2. backend
   - `backend/.env.example`에 적힌 이름으로 PC 환경변수를 넣음 (값은 파일에 쓰지 않음)
   - `cd backend` → `.\mvnw.cmd spring-boot:run` (http://localhost:8797)
3. frontend
   - `frontend/.env.example`을 복사해 `.env` 만들기 (API 주소만)
   - `cd frontend` → `npm install` → `npm run dev` (http://localhost:5173)
4. ml
   - `ml/.env.example`에 적힌 이름으로 PC 환경변수를 넣음
   - `cd ml` → `python -m venv .venv` → `.venv\Scripts\activate`
   - `pip install -r requirements.txt` → `fastapi dev app/main.py` (http://localhost:8000)
   - 상품 첫 적재, 도움말 적재(엑셀 → CSV → DB) 방법은 [ml/README.md](ml/README.md)

<br>

## 테스트 방법

| 폴더 | 명령 (그 폴더에서) |
| --- | --- |
| frontend | `npm run lint && npm test && npm run build` |
| backend | `.\mvnw.cmd test` → `.\mvnw.cmd -Psast compile spotbugs:check` |
| ml | 가상환경을 켜고 `pytest` |

develop, main으로 PR을 올리거나 push하면 GitHub Actions가 frontend(lint, test, build)와 backend(SpotBugs) 검사를 자동으로 돌린다.
