<p align="center">
  <img src="../frontend/src/assets/images/logo_avatar.jpg" alt="캐링 로고" width="120">
  <img src="../frontend/src/assets/images/linky_warning.png" alt="진지한 표정의 링키" width="120">
</p>

# backend
> 캐링 서버 (Spring Boot)

---

## 역할
- 화면(frontend)이 부르는 API 전체: 상품 검색, 상세, 비교, 랭킹, 맞춤 추천, 계산 기록, 신용 진단, 도움말, 회원, 상품 신고, 관리자
- 회원 로그인은 카카오, 네이버 소셜 로그인 + 쿠키 세션. 관리자는 이메일로 받은 토큰으로 로그인
- 상품 갱신(수집, 정제, 반영, 되돌리기)과 신용 진단 점수는 FastAPI(ml)에 맡긴다. 외부 호출은 `common/client/FastApiClient` 한 곳에서만 한다.
- 매일 자동 작업(`admin/batch/`): 06:00 공시 종료일이 지난 상품 판매 종료, 04:00 신청한 지 14일 지난 관리자 승인 대기 정리
- 호출 순서: 화면 → Spring Boot → FastAPI

## 사용 기술
- Java 17, Spring Boot 4, Maven (`mvnw.cmd` 포함)
- Spring Web MVC, Spring Data JPA, Spring Security, OAuth2 Client (카카오, 네이버), Validation, Mail (관리자 메일), Thymeleaf (메일 틀)
- Lombok, Oracle JDBC (ojdbc17)
- 검사: JUnit (spring-boot-starter-test 계열), SpotBugs + FindSecBugs (`sast` 프로필)

## 패키지 구조
```
backend/
├─ pom.xml                     라이브러리 목록 (Maven)
├─ spotbugs-exclude.xml        SpotBugs 제외 규칙
└─ src/
    ├─ main/
    │   ├─ java/chorong/
    │   │   ├─ BackendApplication.java
    │   │   ├─ common/         config, dto, exception, interceptor, util, client
    │   │   ├─ member/         회원, 소셜 로그인
    │   │   ├─ wish/           찜
    │   │   ├─ history/        최근 본, 최근 검색, 비교 내역
    │   │   ├─ product/        상품 상세, 비교용 조회
    │   │   ├─ search/         상품 찾기
    │   │   ├─ recommend/      맞춤 추천
    │   │   ├─ ranking/        랭킹
    │   │   ├─ calculator/     계산 기록
    │   │   ├─ credit/         신용 셀프 진단
    │   │   ├─ help/           도움말
    │   │   ├─ report/         상품 신고
    │   │   └─ admin/          관리자 (batch/ 포함)
    │   └─ resources/
    │       ├─ application.properties   설정 (비밀 값은 ${환경변수} 자리만)
    │       ├─ mail/                    메일 로고
    │       └─ templates/mail/          관리자 메일 HTML 틀
    └─ test/java/chorong/      테스트 (main과 같은 패키지, 이름 + Test.java)
```

기능 폴더 안 모양
```
{기능}/
├─ controller/
├─ dto/
├─ entity/       (search, ranking은 없음)
├─ repository/   (search, ranking은 없음)
└─ service/
```

## 시작하기 (내 PC)
JDK 17이 필요하다. (`java -version`으로 확인, Maven은 `mvnw.cmd`가 받아 옴)

**1. DB 준비**
Oracle 21c XE에서 저장소 맨 위 `db/schema.sql`을 실행한다. ([db/README.md](../db/README.md) 참고) JPA는 테이블을 만들지 않고 검사만 한다. (`ddl-auto=validate`)

**2. 환경 변수**
`.env.example`에 적힌 이름으로 PC 환경변수를 넣는다. 값은 파일에 쓰지 않는다.

| 이름 | 쓰는 곳 |
| --- | --- |
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Oracle 접속 |
| `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET` | 카카오 로그인 |
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 네이버 로그인 |
| `MAIL_USERNAME`, `MAIL_PASSWORD` | 관리자 메일 보내기 (Gmail) |
| `FASTAPI_BASE_URL` | FastAPI 주소 (없으면 `http://localhost:8000`) |
| `FASTAPI_TOKEN` | FastAPI 호출 토큰 (ml과 같은 값) |
| `REPORT_KEY_SECRET` | 상품 신고 1인 1회 키 |
| `FRONT_URL` | 화면 주소, CORS 허용 (없으면 `http://localhost:5173`) |

환경변수를 바꾼 뒤에는 VSCode(터미널)를 다시 열어야 적용된다.

**3. 서버 실행**
```bash
.\mvnw.cmd spring-boot:run   # backend 폴더에서, http://localhost:8797
```
상품 갱신, 신용 진단 점수를 쓰려면 FastAPI(ml)도 켜 둔다.

**서버 종료**
`ctrl` + `C` => 종료하시겠습니까? `Y` 입력

## 테스트, 검사
```bash
.\mvnw.cmd test                           # 테스트 전체
.\mvnw.cmd -Psast compile spotbugs:check  # 정적 검사 (SpotBugs + FindSecBugs)
```
- `BackendApplicationTests`는 서버 전체를 띄워 보므로 위 환경변수와 DB 접속이 있어야 통과한다.
- 테스트는 대상과 같은 패키지에 `이름Test.java`로 둔다. 테스트 하나에 확인 하나, 본문은 `Given`, `When`, `Then` 주석으로 나눈다.
- PR 올리기 전에 두 명령이 모두 통과해야 한다.
- develop, main으로 PR을 올리거나 push하면 GitHub Actions가 SpotBugs 검사를 자동으로 돌린다. (`.github/workflows/ci.yml`, 테스트는 Oracle이 필요해 자동 검사에서 빠짐)

## 배포 (AWS EC2 + Docker)
EC2 1대에서 Spring Boot, FastAPI, Oracle XE가 각각 Docker 컨테이너로 돈다. 화면의 서버 요청은 Cloudflare를 거쳐 이 Spring Boot 컨테이너로 온다.

1. PC에서 jar를 만든다. (테스트도 같이 돌아가므로 PC 환경변수와 DB 접속이 있어야 함)
   ```bash
   .\mvnw.cmd package   # 테스트 뒤 target/ 폴더에 jar 생성
   ```
2. jar를 scp로 EC2에 보낸다.
3. EC2에서 `docker build`로 이미지를 만들고 컨테이너를 실행한다. (이미지 저장소는 쓰지 않음)
4. 환경변수는 컨테이너에 넣는다. 이름은 위 "환경 변수" 표와 같고, 값만 배포용으로 바꾼다.
   - `DB_URL`: EC2 안 Oracle XE 컨테이너
   - `FASTAPI_BASE_URL`: EC2 안 FastAPI 컨테이너
   - `FRONT_URL`: 배포된 화면 주소 (CORS 허용, 소셜 로그인 뒤 돌아갈 곳, 관리자 메일의 로그인 링크)
5. 카카오, 네이버 개발자 콘솔에는 배포 서버의 로그인 redirect 주소(`/login/oauth2/code/kakao`, `/naver`)를 등록해 둔다.

## 참고
- 응답은 공통 모양 `ApiResponse`, 오류는 `ErrorCode` + `BusinessException` → `GlobalExceptionHandler`로 보낸다.
- 회원 확인은 `LoginInterceptor`, 관리자 확인은 `AdminInterceptor`(`WebConfig`에 등록)가 한다. 남의 자원과 없는 자원은 같은 404로 응답한다.
- 엔티티를 만들거나 고칠 때는 `db/schema.sql`의 테이블과 칼럼 이름, 타입을 맞춘다. 다르면 서버가 뜨지 않는다. (`validate`)
- SpotBugs 제외 구역: `dto`, `service`, `controller` 패키지는 일부 검사(`EI_EXPOSE_REP`, `EI_EXPOSE_REP2`)가 꺼져 있다. 목록을 DTO나 필드에 담을 때는 `List.copyOf(목록)`으로 복사해 담는다.
- 응답에 새 코드 값(enum)을 넣으면 frontend `constants/options.js` 이름 표에도 같이 넣는다. (빠지면 화면에 '기타'로 보임)
- 비밀 값은 코드와 파일에 쓰지 않는다. `.env` 파일은 GitHub에 올리지 않는다.
