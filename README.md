<p align="center">
  <img src="frontend/src/assets/images/logo_slogan.png" alt="캐링 로고: 대출, 더 쉽게 연결되다" width="320">
  <img src="frontend/src/assets/images/linky.png" alt="캐링 캐릭터 링키" width="140">
</p>

# 캐링 (CashLink)

**대출, 더 쉽게 연결되다**

> 간결, 간편, 쉬운 정보! 대출, 더 이상 어렵지 않다!

대출이 처음인 사람도 쉽게 대출 정보를 찾고 비교할 수 있는 **입문용 대출 정보 포털**.
대출 상품을 판매하거나 신청, 심사를 받지 않는 순수 정보 사이트.

### [서비스 바로가기: cashlink.dpdns.org](https://cashlink.dpdns.org/)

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
| 계산기 | 대출 이자, 갈아타기, DSR, 집 살 때 대출한도, 상환능력 기반 대출 |
| 신용 셀프 진단 | 문항 선택으로 신용 점수 구간 진단 (학습으로 만든 보기별 점수표) |
| 소비 습관 | 수입과 지출을 넣으면 항목별 절약 포인트를 보여 주고 결과를 그림, PDF로 저장 |
| 도움말 | 자주 묻는 질문, 대출 용어 사전, 금융 팁, 필요 서류 체크리스트, 불법 금융 대응, 어느 화면에서나 여는 상시 도우미 |
| 회원 (MY) | 카카오, 네이버 소셜 로그인 / 찜, 최근 본 상품, 검색, 비교, 추천, 계산, 진단 기록 |
| 상품 신고 | 잘못된 상품 정보 신고 (회원) |
| 관리자 | 상품 수집, 정제, 확인 후 반영, 반영 이력과 되돌리기, 신고 처리, 관리자 계정 승인, 활동 기록 |

<br>

## 기술 스택

| 구분 | 사용 |
| --- | --- |
| Frontend | React (Vite), JavaScript, react-router-dom, zustand, axios, styled-components, html-to-image, jspdf |
| Backend | Java 17, Spring Boot 4, Spring Data JPA, Spring Security, OAuth2 Client(카카오, 네이버), Validation, Mail, Thymeleaf, Lombok, Maven |
| Data / Model | Python 3.11, FastAPI, pandas, scikit-learn, requests, SQLAlchemy, oracledb |
| DB | Oracle 21c XE |
| 테스트, 검사 | Vitest, ESLint, JUnit, SpotBugs + FindSecBugs, pytest, GitHub Actions (CI) |
| 배포 | Cloudflare Pages (화면), AWS EC2 + Docker (Spring Boot, FastAPI, Oracle XE) |
| 협업 | Git, GitHub, Jira, Discord |

<br>

## 배포 구조

```mermaid
flowchart LR
    U[사용자 브라우저] --> CF[Cloudflare]
    CF --> P[Cloudflare Pages<br>React 화면]
    CF --> S
    subgraph EC2[AWS EC2 1대, Docker 컨테이너 3개]
        S[Spring Boot] --> F[FastAPI]
        S --> D[(Oracle XE)]
        F --> D
    end
```

| 구분 | 위치 | 방식 |
| --- | --- | --- |
| 화면 (frontend) | Cloudflare Pages | `npm run build`로 만든 `dist/`를 업로드 |
| 서버 (backend) | AWS EC2 (t3.small, Amazon Linux 2023) | Docker 컨테이너 |
| 데이터 처리 (ml) | 같은 EC2 | Docker 컨테이너 |
| DB | 같은 EC2 | Oracle XE Docker 컨테이너 (`gvenzl/oracle-xe:21-slim`) |

- 화면도, 화면이 보내는 서버 요청도 Cloudflare를 거친다. 서버 요청은 EC2의 Spring Boot가 받고, FastAPI는 Spring Boot만 부른다. (화면 → Spring Boot → FastAPI)
- 서버 배포: PC에서 만든 Spring Boot jar와 ml 소스를 scp로 EC2에 보내고, EC2에서 `docker build`로 이미지를 만들어 실행한다. (이미지 저장소는 쓰지 않음)
- 비밀 값(DB 비밀번호, API 키, 토큰)은 저장소에 두지 않고 EC2에서 컨테이너 환경변수로 넣는다.
- 폴더별 배포 순서는 각 README의 "배포", 내 PC에서 실행하는 방법은 "시작하기 (내 PC)"에 있다.

<br>

## 폴더 구조

```
chorongs/
├─ .github/                 Code Owners, CI (GitHub Actions)
├─ db/                      테이블 생성 SQL (schema.sql), 테이블 안내 (README.md)
├─ ml/
│   ├─ requirements.txt     파이썬 라이브러리 목록
│   ├─ app/                 FastAPI (상품 수집, 정제, 검증 + 신용 진단 점수 API, 보기별 점수표)
│   └─ data/
│       ├─ csv/             원본, 학습용, 도움말 CSV (GitHub에 안 올림)
│       ├─ ipynb/           정제 검증, 진단 모델 학습, 평가, 예상 금리, 도움말 확인 노트북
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

| 폴더 | 내용 | 배포 위치 |
| --- | --- | --- |
| [frontend](frontend/README.md) | React 화면 | Cloudflare Pages |
| [backend](backend/README.md) | Spring Boot 서버 | AWS EC2 (Docker) |
| [ml](ml/README.md) | FastAPI 데이터 처리 | AWS EC2 (Docker) |
| [db](db/README.md) | 테이블 생성 SQL, ERD | AWS EC2 (Oracle XE Docker) |

호출 순서: 화면 → Spring Boot → FastAPI (화면이 FastAPI를 직접 부르지 않음)

<br>

## 테스트 방법

| 폴더 | 명령 (그 폴더에서) |
| --- | --- |
| frontend | `npm run lint && npm test && npm run build` |
| backend | `.\mvnw.cmd test` → `.\mvnw.cmd -Psast compile spotbugs:check` |
| ml | 가상환경을 켜고 `pytest` |

develop, main으로 PR을 올리거나 push하면 GitHub Actions가 frontend(lint, test, build)와 backend(SpotBugs) 검사를 자동으로 돌린다.

<br>

## 팀원별 역할 분담

<table>
  <tr align="center">
    <td><b>팀원</b></td>
    <td width="560"><b>맡은 기능</b></td>
  </tr>
  <tr>
    <td align="center">
      <img src="frontend/src/assets/images/team_js5927kim.png" alt="김진석 캐리커처" width="150"><br>
      <a href="https://github.com/js5927kim"><i>김진석</i></a><br>
      Backend · Frontend
    </td>
    <td>
      <ul>
        <li>대출 이자 계산기 (서버, 화면): 상환 방식별 계산, 회차별 납입 표, 그래프, 계산 기록</li>
        <li>기타 계산기 (서버, 화면): 갈아타기, DSR, 상환능력 기반 대출, 집 살 때 대출한도</li>
        <li>신용 셀프 진단 (서버, 화면): 진단 문항, 점수 게이지, 결과 카드, 진단 결과 저장</li>
        <li>상품 상세 창(서버, 화면)</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="frontend/src/assets/images/team_cogmlek12-afk.png" alt="김채희 캐리커처" width="150"><br>
      <a href="https://github.com/cogmlek12-afk"><i>김채희</i></a><br>
      Frontend
    </td>
    <td>
      <ul>
        <li>웰컴 화면: 소개, 도구 바로가기, 도움말 바로가기</li>
        <li>맞춤 추천: 추천 창, 단계별 입력, 추천 결과 카드, 추천 이유, 내 조건 안내</li>
        <li>도움말: 상시 도우미, 자주 묻는 질문, 용어 사전, 필요 서류 체크리스트, 불법 금융 대응</li>
        <li>대출 랭킹 화면</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="frontend/src/assets/images/team_jung-yoonb.png" alt="배정윤 캐리커처" width="150"><br>
      <a href="https://github.com/Jung-YoonB"><i>배정윤</i></a><br>
      Backend · Frontend · Data
    </td>
    <td>
      <ul>
        <li>기본 세팅: 저장소, 서버 공통 응답, 오류 처리, 로그인 확인, 프론트 기본 세팅</li>
        <li>맞춤 추천 (서버): 추천 계산, 추천 근거, 내 조건 판정, 결과 저장</li>
        <li>관리자 (서버, 화면): 가입, 토큰 로그인, 상품 갱신, 확인 후 반영, 반영 이력과 되돌리기, 자동 판매 종료 확인, 계정 관리, 활동 기록</li>
        <li>상품 신고 (서버, 화면): 신고, 신고 상품 처리, 숨기기와 다시 보이기</li>
        <li>회원 화면: 로그인, 가입, MY, 찜 버튼</li>
        <li>데이터 처리 (FastAPI): 공공 API 수집, 상품 정제 및 적재, 신용 진단 점수 API, 도움말 적재</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="frontend/src/assets/images/team_jangjaeyeong.png" alt="장재영 캐리커처" width="150"><br>
      <a href="https://github.com/jangjaeyeong"><i>장재영</i></a><br>
      Backend
    </td>
    <td>
      <ul>
        <li>회원: 카카오, 네이버 소셜 로그인, 가입, 로그아웃, 회원 정보 수정, 탈퇴</li>
        <li>MY 기록: 찜, 최근 본 대출, 최근 검색, 비교 내역, MY 요약</li>
        <li>도움말: 자주 묻는 질문, 용어 사전, 금융 TIP, 의견 남기기, 도움말 평가, 용어 추가 요청</li>
        <li>대출 랭킹: 상품 조회 기록, 기준별 랭킹, 랭킹 필터</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="frontend/src/assets/images/team_philip107-jo.png" alt="조빌립 캐리커처" width="150"><br>
      <a href="https://github.com/philip107-jo"><i>조빌립</i></a><br>
      Backend · Frontend
    </td>
    <td>
      <ul>
        <li>상품 찾기 (서버, 화면): 상세 검색, 간편 검색, 필터 칩</li>
        <li>대출 비교 (서버, 화면): 비교용 상품 조회, 비교 카드, 비교표, 판정 요약</li>
        <li>공통 화면: 레이아웃(상단바, 메뉴, 푸터, 모바일 탭바), 공통 부품</li>
        <li>소비 습관 추천: 지출 입력, 항목별 절약 포인트, 결과 그림과 PDF 저장</li>
      </ul>
    </td>
  </tr>
</table>
