<p align="center">
  <img src="src/assets/images/logo_avatar.jpg" alt="캐링 로고" width="120">
  <img src="src/assets/images/linky_hello.png" alt="인사하는 링키" width="120">
</p>

# frontend
> 캐링 화면 (React + Vite)

---

## 역할
- 사용자가 보는 화면 전체: 웰컴, 맞춤 추천, 상품 찾기, 비교, 랭킹, 계산기, 금융 진단(신용 셀프 진단, 소비 습관), 도움말, 로그인, MY, 관리자
- 서버 요청은 Spring Boot로만 보낸다. FastAPI를 직접 부르지 않는다. (서버 주소는 `VITE_API_BASE_URL`)
- 로그인은 서버의 쿠키 세션으로 한다. 토큰, 쿠키 값을 브라우저 저장소에 두지 않는다.

## 추가 라이브러리
모두 `package.json`에 들어 있어서 `npm install` 한 번으로 설치된다.

- axios : 서버 요청 (`src/api/axiosInstance.js`)
- zustand : 여러 화면이 같이 쓰는 상태 (`src/store/`)
- react-router-dom : 주소 이동 (`src/App.jsx`)
- styled-components : 스타일
- html-to-image, jspdf : 신용 진단, 소비 습관 결과를 그림, PDF로 저장
- vitest (개발용) : 테스트

## 라우팅 구조
- `/`                   : HomePage (웰컴)
- `/recommend`          : RecommendPage (추천 결과)
- `/search`             : SearchPage > DetailSearch (상세 검색)
- `/search/simple`      : SearchPage > SimpleSearch (간편 검색)
- `/compare`            : ComparePage (대출 비교)
- `/ranking`            : RankingPage (대출 랭킹)
- `/calc`               : CalculatorPage > LoanCalculator (대출 이자 계산기)
- `/calc/change`        : CalculatorPage > ChangeCalculator (갈아타기 계산기)
- `/calc/dsr`           : CalculatorPage > DsrCalculator (DSR 계산기)
- `/calc/home`          : CalculatorPage > HomeLimitCalculator (집 살 때 대출한도 계산기)
- `/calc/reverse`       : CalculatorPage > ReverseCalculator (상환능력 기반 대출 계산기)
- `/diagnosis/credit`   : DiagnosisPage > CreditCheck (신용 셀프 진단, `/diagnosis`는 여기로 이동)
- `/diagnosis/habit`    : DiagnosisPage > HabitCheck (소비 습관 추천)
- `/help/faq`           : HelpPage > FaqList (자주 묻는 질문, `/help`는 여기로 이동)
- `/help/terms`         : HelpPage > TermDictionary (대출 용어 사전)
- `/help/tips`          : HelpPage > FinanceTipList (금융 TIP)
- `/help/docs`          : HelpPage > DocChecklist (필요 서류 체크리스트)
- `/help/illegal`       : HelpPage > IllegalGuide (불법 금융 대응)
- `/login`              : LoginPage (카카오, 네이버 로그인)
- `/oauth/callback`     : OAuthCallbackPage (소셜 로그인 처리, 가입)
- `/my`, `/my/:section` : MyPage (MY)
- `/admin/login`        : AdminLoginPage (관리자 로그인)
- `/admin/join`         : AdminJoinPage (관리자 가입)
- `/admin`, `/admin/:section` : RequireAdmin > AdminPage (관리자 상품 관리)
- `*`                   : NotFoundPage

모든 주소는 `Layout`(상단바, 도우미, 푸터, 탭바) 안에 그린다. 상품 상세 창, 맞춤 추천 창은 주소 없이 `Layout`에서 띄운다.

## 폴더 구조
```
frontend/
├─ public/            파비콘 (주소로 바로 쓰는 파일)
└─ src/
    ├─ main.jsx       BrowserRouter, GlobalStyle, App
    ├─ App.jsx        주소 규칙표 (Routes)
    ├─ api/           서버 요청 함수 (axios), 기능별 파일
    ├─ store/         공용 상태 (zustand)
    ├─ styles/        GlobalStyle, 공통 스타일
    ├─ constants/     고정 글, 선택지, 서버 코드 값의 화면 이름 표
    ├─ utils/         계산, 형식, 입력 검사 함수
    ├─ assets/        icons/, images/
    ├─ components/    layout, ui, common, 기능별 폴더
    └─ pages/         주소 하나당 페이지 하나 (admin/ 관리자)
```

## 시작하기 (내 PC)
Node 24가 필요하다. (`node -v`로 확인)

**환경 변수**
`.env.example`을 복사해 `.env`를 만든다. API 주소만 두고 키, 비밀번호는 넣지 않는다. (프론트 `.env` 값은 누구나 볼 수 있음)
```bash
VITE_API_BASE_URL=http://localhost:8797
```

**프로젝트 실행**
```bash
npm install     # 최초 1회 (frontend 폴더에서)
npm run dev     # http://localhost:5173
```
서버(backend)가 켜져 있어야 상품, 로그인 등 서버 값을 쓰는 화면이 보인다.

**프로젝트 실행 종료**
`ctrl` + `C` => 종료하시겠습니까? `Y` 입력

## 테스트, 검사
```bash
npm run lint        # 문법, 규칙 검사 (ESLint)
npm run lint:fix    # 고칠 수 있는 것은 자동 수정
npm test            # 테스트 전체 한 번 실행 (Vitest)
npm run test:watch  # 저장할 때마다 테스트 다시 실행
npm run build       # 배포용 빌드 (dist/)
```
- 테스트 파일은 대상 파일 옆에 `이름.test.js`로 둔다. (`utils/`, `store/`, `api/`, `constants/`)
- 테스트 하나에 확인 하나, 본문은 `Given`, `When`, `Then` 주석으로 나눈다.
- PR 올리기 전에 세 가지가 모두 통과해야 한다.
  ```bash
  npm run lint && npm test && npm run build
  ```
- develop, main으로 PR을 올리거나 push하면 GitHub Actions가 같은 세 가지를 자동으로 돌린다. (`.github/workflows/ci.yml`)

## 배포 (Cloudflare Pages)
화면은 빌드한 `dist/` 폴더를 Cloudflare Pages에 올려 배포한다.

1. `.env.production`에 배포 서버의 API 주소를 `VITE_API_BASE_URL`로 넣는다. (`npm run build`가 이 파일을 읽음, GitHub에 안 올림)
2. 배포 전 검사와 빌드를 한다.
   ```bash
   npm run lint && npm test && npm run build   # dist/ 생성
   ```
3. Cloudflare Pages 프로젝트에 `dist/` 폴더를 업로드한다.
4. 서비스 주소에서 화면이 뜨고, 상품 목록처럼 서버 값을 쓰는 화면이 보이는지 확인한다.

## 참고
- 패키지 매니저는 npm만 쓴다.
- 컴포넌트는 `.jsx`, 그 밖의 로직은 `.js`. TypeScript는 쓰지 않는다.
- 스타일은 styled-components로 쓰고, 인라인 스타일(`style={{...}}`)은 쓰지 않는다.
- 화면에 보이는 글은 한글로 쓴다. 이미지 `<img>`에는 `alt`를 꼭 쓴다.
- 서버가 보낸 코드 값은 `utils/format.js`의 `labelOf(이름 표, 코드)`로 화면 글로 바꾼다. 서버에 새 코드 값이 생기면 `constants/options.js` 이름 표에도 넣는다. (빠지면 화면에 '기타'로 보임)
- 오류 문구에 서버 오류 원문, 상태 번호, 영어 코드를 보이지 않는다.
