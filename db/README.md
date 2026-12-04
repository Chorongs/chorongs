<p align="center">
  <img src="../frontend/src/assets/images/logo_avatar.jpg" alt="캐링 로고" width="120">
  <img src="../frontend/src/assets/images/linky.png" alt="캐링 캐릭터 링키" width="100">
</p>

# db
> 캐링 DB (Oracle 21c XE)

---

## 역할
- `schema.sql`: 테이블 31개와 시퀀스 1개(`seq_recommend_save`)를 만드는 SQL. 표와 칸마다 설명 주석(`COMMENT ON`)이 있다.
- Spring Boot(JPA)는 테이블을 만들지 않고, 엔티티가 이 테이블과 맞는지 검사만 한다. (`ddl-auto=validate`)
- FastAPI(ml)도 같은 DB에 상품 적재, 반영, 되돌리기, 도움말 적재를 한다.

## ERD
`schema.sql` 기준이다. 표가 많아 4묶음으로 나눴고, 그림에는 기본키(PK), 외래키(FK), 중복 금지 칸(UK)만 넣었다. 모든 칸과 설명은 `schema.sql`에 있다.

- 선 위 글자는 외래키 칸 이름이다.
- `||--o{`: 한쪽 1개에 여러 개가 붙음 (예: 회원 1명에 찜 여러 개)
- `||--o|`: 한쪽 1개에 0개 또는 1개가 붙음 (예: 회원 1명에 진단 결과 1개)
- `|o--o{`: 외래키 칸이 비어 있을 수 있음 (예: 아직 처리하지 않은 신고의 처리 관리자)
- 다른 묶음의 표는 PK만 보이게 넣었다.

### 회원과 회원 기록

```mermaid
erDiagram
    member ||--o{ wish : "member_id"
    loan_product ||--o{ wish : "product_id"
    member ||--o{ recent_view : "member_id"
    loan_product ||--o{ recent_view : "product_id"
    member ||--o{ search_history : "member_id"
    member ||--o{ compare_history : "member_id"
    loan_product ||--o{ compare_history : "product_a_id"
    loan_product ||--o{ compare_history : "product_b_id"
    member ||--o{ calc_history : "member_id"
    member ||--o{ change_calc_history : "member_id"
    member ||--o{ dsr_calc_history : "member_id"
    dsr_calc_history ||--o{ dsr_loan : "dsr_id"
    member ||--o{ reverse_calc_history : "member_id"
    member ||--o{ home_limit_calc_history : "member_id"
    home_limit_calc_history ||--o{ home_other_loan : "home_id"
    member ||--o| diagnosis_report : "member_id"
    member ||--o{ recommend_result : "member_id"
    loan_product ||--o{ recommend_result : "product_id"
    member {
        NUMBER member_id PK
        VARCHAR2 login_type UK
        VARCHAR2 social_id UK
    }
    wish {
        NUMBER wish_id PK
        NUMBER member_id FK, UK
        NUMBER product_id FK, UK
    }
    recent_view {
        NUMBER view_id PK
        NUMBER member_id FK, UK
        NUMBER product_id FK, UK
    }
    search_history {
        NUMBER search_id PK
        NUMBER member_id FK, UK
        VARCHAR2 search_label UK
    }
    compare_history {
        NUMBER compare_id PK
        NUMBER member_id FK, UK
        NUMBER product_a_id FK, UK
        NUMBER product_b_id FK, UK
    }
    calc_history {
        NUMBER calc_id PK
        NUMBER member_id FK
    }
    change_calc_history {
        NUMBER change_id PK
        NUMBER member_id FK
    }
    dsr_calc_history {
        NUMBER dsr_id PK
        NUMBER member_id FK
    }
    dsr_loan {
        NUMBER dsr_loan_id PK
        NUMBER dsr_id FK, UK
        NUMBER sort_no UK
    }
    reverse_calc_history {
        NUMBER reverse_id PK
        NUMBER member_id FK
    }
    home_limit_calc_history {
        NUMBER home_id PK
        NUMBER member_id FK
    }
    home_other_loan {
        NUMBER home_other_loan_id PK
        NUMBER home_id FK, UK
        NUMBER sort_no UK
    }
    diagnosis_report {
        NUMBER report_id PK
        NUMBER member_id FK, UK
    }
    recommend_result {
        NUMBER result_id PK
        NUMBER member_id FK
        NUMBER save_id UK
        NUMBER product_id FK
        NUMBER rank_no UK
    }
    loan_product {
        NUMBER product_id PK
    }
```

### 대출 상품과 신고

```mermaid
erDiagram
    tag ||--o{ product_tag : "tag_id"
    loan_product ||--o{ product_tag : "product_id"
    loan_product ||--o{ product_rate : "product_id"
    loan_product ||--o{ product_rate_month : "product_id"
    loan_product ||--o{ loan_report : "product_id"
    member ||--o{ loan_report : "member_id"
    admin |o--o{ loan_report : "handled_by"
    loan_product {
        NUMBER product_id PK
        VARCHAR2 source UK
        VARCHAR2 source_code UK
        VARCHAR2 loan_type UK
    }
    tag {
        NUMBER tag_id PK
        VARCHAR2 tag_type UK
        VARCHAR2 tag_value UK
    }
    product_tag {
        NUMBER pt_id PK
        NUMBER tag_id FK, UK
        NUMBER product_id FK, UK
    }
    product_rate {
        NUMBER rate_id PK
        NUMBER product_id FK, UK
        VARCHAR2 rate_kind UK
        VARCHAR2 rate_key UK
    }
    product_rate_month {
        NUMBER rate_month_id PK
        VARCHAR2 dcls_month UK
        NUMBER product_id FK, UK
        VARCHAR2 rate_kind UK
        VARCHAR2 rate_key UK
    }
    loan_report {
        NUMBER report_id PK
        NUMBER product_id FK, UK
        NUMBER member_id FK
        VARCHAR2 report_key UK
        NUMBER handled_by FK
    }
    member {
        NUMBER member_id PK
    }
    admin {
        NUMBER admin_id PK
    }
```

### 관리자와 상품 반영

```mermaid
erDiagram
    admin |o--o{ admin : "approved_by"
    admin ||--o{ admin_token : "admin_id"
    admin |o--o{ product_update_history : "admin_id"
    product_update_history |o--o{ product_update_history : "target_history_id"
    product_update_history ||--o{ product_snapshot : "history_id"
    loan_product ||--o{ product_snapshot : "product_id"
    admin |o--o{ product_snapshot : "checked_by"
    admin ||--o{ import_job : "requested_by"
    import_job ||--o{ import_item : "job_id"
    loan_product |o--o{ import_item : "product_id"
    admin {
        NUMBER admin_id PK
        VARCHAR2 admin_email UK
        NUMBER approved_by FK
    }
    admin_token {
        NUMBER token_id PK
        NUMBER admin_id FK
    }
    product_update_history {
        NUMBER history_id PK
        NUMBER admin_id FK
        NUMBER target_history_id FK
    }
    product_snapshot {
        NUMBER snapshot_id PK
        NUMBER history_id FK, UK
        NUMBER product_id FK, UK
        NUMBER checked_by FK
    }
    import_job {
        NUMBER job_id PK
        NUMBER requested_by FK
    }
    import_item {
        NUMBER item_id PK
        NUMBER job_id FK
        NUMBER product_id FK
    }
    loan_product {
        NUMBER product_id PK
    }
```

### 도움말

```mermaid
erDiagram
    member ||--o{ help_vote : "member_id"
    help_content ||--o{ help_vote : "help_id"
    help_content {
        NUMBER help_id PK
        VARCHAR2 help_type UK
        NUMBER help_no UK
    }
    help_stat {
        NUMBER stat_id PK
        VARCHAR2 target_type UK
        VARCHAR2 target_key UK
    }
    help_vote {
        NUMBER vote_id PK
        NUMBER member_id FK, UK
        NUMBER help_id FK, UK
    }
    help_question {
        NUMBER question_id PK
    }
    term_request {
        NUMBER request_id PK
        VARCHAR2 term_word UK
    }
    member {
        NUMBER member_id PK
    }
```

## 테이블 목록

| 묶음 | 표 | 내용 |
| --- | --- | --- |
| 회원과 회원 기록 | `member` | 회원 (소셜 계정 1개 = 회원 1명, 탈퇴해도 행은 남기고 `member_status=0`) |
| | `wish` | 찜한 상품 (회원당 30개) |
| | `recent_view` | 최근 본 상품 (회원당 10개) |
| | `search_history` | 최근 검색 (회원당 10개) |
| | `compare_history` | 상품 비교 이력 (회원당 10개) |
| | `calc_history` | 대출 이자 계산 이력 (회원당 10개) |
| | `change_calc_history` | 갈아타기 계산 이력 (회원당 10개) |
| | `dsr_calc_history` | DSR 계산 이력 (회원당 10개, 넣은 대출은 `dsr_loan`) |
| | `dsr_loan` | DSR 계산에 넣은 대출 목록 (계산 1번에 1건부터 10건) |
| | `reverse_calc_history` | 상환능력 기반 대출 계산 이력 (회원당 10개) |
| | `home_limit_calc_history` | 집 살 때 대출한도 계산 이력 (회원당 10개, 다른 대출은 `home_other_loan`) |
| | `home_other_loan` | 집 살 때 대출한도 계산에 넣은 다른 대출 (계산 1번에 0건부터 10건) |
| | `diagnosis_report` | 신용 진단 최신 결과 (회원당 1개, 설문 답변은 저장하지 않음) |
| | `recommend_result` | 저장한 추천 결과 (상품 번호와 라벨만, 회원당 저장 10개) |
| 대출 상품과 신고 | `loan_product` | 대출 상품 (서민금융진흥원 + 금융감독원 통합) |
| | `tag` | 필터 칩 값 |
| | `product_tag` | 상품과 필터 칩 연결 |
| | `product_rate` | 상품별 구간 금리 (최신 월만) |
| | `product_rate_month` | 월별 금리 누적 |
| | `loan_report` | 상품 정보 오류 신고 (1인 1회) |
| 관리자와 상품 반영 | `admin` | 관리자 계정 (가입 신청 → 승인권자 승인, 관리자가 0명이면 첫 가입자가 승인권자) |
| | `admin_token` | 관리자 로그인 토큰 |
| | `product_update_history` | 상품 반영 이력 (첫 적재, 반영, 자동 판매 종료, 숨김, 다시 보이기, 되돌리기) |
| | `product_snapshot` | 되돌리기용 변경 전 내용 |
| | `import_job` | 상품 불러오기 작업 (결과를 24시간 보관) |
| | `import_item` | 불러오기로 바뀐 상품 (관리자가 골라 반영) |
| 도움말 | `help_content` | 도움말 FAQ, 용어, TIP (엑셀 → CSV → DB 적재, DB 직접 수정 금지) |
| | `help_stat` | 도움말 통계 (연 횟수, 도움돼요와 아니에요 수) |
| | `help_vote` | 회원별 도움말 평가 |
| | `help_question` | 이용자 질문 (회원 번호는 저장하지 않음) |
| | `term_request` | 용어 추가 요청 |

## 시작하기 (내 PC)
1. SQL Developer에서 Oracle 21c XE의 내 계정으로 접속한다.
2. `schema.sql`을 열고 스크립트 실행(`F5`)으로 전체를 실행한다.
3. 테이블을 처음부터 다시 만들 때만 맨 위 `DROP` 줄의 주석을 풀고 실행한다. (데이터가 모두 지워짐)
4. 상품, 도움말 데이터는 ml에서 넣는다. ([ml/README.md](../ml/README.md)의 "상품 첫 적재", "도움말 적재")

## 배포
배포 DB는 AWS EC2 안의 Oracle XE Docker 컨테이너(`gvenzl/oracle-xe:21-slim`)다. 이 DB의 테이블도 `schema.sql`과 같아야 Spring Boot가 시작된다. (`ddl-auto=validate`)

## 참고
- 테이블을 고치면 `schema.sql`, backend 엔티티, 위 ERD를 같이 고친다.
- 개인정보는 필요한 것만 둔다. 진단 설문 답변, 추천 입력값(소득, 신용)은 저장하지 않는다.
- 보관 개수 제한(찜 30, 나머지 기록 10)은 DB가 아니라 backend 코드가 지킨다.
