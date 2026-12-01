// 필요 서류 고정 글 (HP-05 DocChecklist, LY-12 도우미 준비율이 같이 씀). 서버 요청 없음 (API-13)
// 서류 목록과 발급처는 이 파일에만 둔다. 화면에는 글자로만 출력 (E1)
// 체크 상태는 useDocStore가 유형별로 따로 브라우저에 저장하고, 서류 id(id)가 저장 키라 한 번 정하면 바꾸지 않는다.

// 발급처 외부 링크: 코드 안 고정 목록만 쓴다 (E9: 새 창 + rel="noopener noreferrer")
export const DOC_ISSUERS = {
  홈택스: 'https://www.hometax.go.kr',
  정부24: 'https://www.gov.kr',
  국민건강보험공단: 'https://www.nhis.or.kr',
}

// 유형 칩 8개 (첫째가 기본값). 맞춤 추천의 직업 8개(JOB_OPTIONS)에 맞춤: 무직/무소득은 주부와 서류가 거의 같아 '주부/무소득' 한 칩으로 묶고, 전월세는 직업이 아니라 자금 용도라 맨 끝
// 2026-11-25 정부24, 농림축산식품부, 서민금융진흥원 자료로 확인한 것: 농업경영체 등록확인서(정부24, 읍면동 발급), 건강보험 자격득실확인서(정부24, 공단 무료 발급), 소득 없음은 홈택스 '신고사실없음' 사실증명, 알바/계약직 소득증빙(근로계약, 급여명세서, 최근 3개월 입금내역)
// 2026-11-25 금융회사, 공공기관 자료로 추가 확인: 농업 종사 확인 서류는 농지원부, 축산업등록증(가축사육신고확인서), 농업경영체 등록확인서 중 하나(2017년 기사, 현행은 금융회사 확인), 주부 대출은 주민등록등본, 가족관계증명서(우리은행 안내), 배우자 소득 증빙(서울시 정책대출 기준, 상품별로 다름)
// 확인이 안 된 것은 뺐다: 주부/무소득의 혼인관계증명서, 어업경영체 등록확인서의 정부24 발급 링크, 수협 대출의 어선원부 등 추가 서류
export const DOC_TYPES = ['직장인', '사업자', '프리랜서', '알바/계약직', '학생/취준생', '주부/무소득', '농/어업인', '전월세']
export const DOC_TYPE_DEFAULT = DOC_TYPES[0]

// 서류 한 줄: id(저장 키) / name 서류 이름 / hint 짧은 안내 / description 서류 설명 / issuer 발급처 (DOC_ISSUERS의 이름, 없으면 생략)
// 모든 유형이 같이 내는 서류
export const DOC_COMMON = [
  {
    id: 'common-id',
    name: '신분증',
    hint: '주민등록증 또는 운전면허증',
    description: '주민등록증이나 운전면허증 원본이에요. 상담·신청할 때 본인 확인에 써요.',
  },
  {
    id: 'common-resident',
    name: '주민등록등본',
    hint: '최근 3개월 이내 발급',
    description: '정부24에서 받아요. 주소와 함께 사는 가족을 확인하는 서류예요.',
    issuer: '정부24',
  },
]

// 유형별 서류
export const DOC_BY_TYPE = {
  직장인: [
    {
      id: 'worker-employment',
      name: '재직증명서',
      hint: '회사 발급',
      description:
        '회사 인사팀에서 발급해요. 지금 그 회사에 다니는지 확인하는 서류예요. 발급일 기준 1~3개월 이내 것만 받는 곳이 많아요.',
    },
    {
      id: 'worker-income',
      name: '근로소득 원천징수영수증 / 급여명세서',
      hint: '원천징수영수증(최근 1년) / 급여명세서(최근 3개월)',
      description:
        '홈택스나 회사에서 받아요. 최근 1년 동안 번 돈과 낸 세금을 보여줘요. 입사 1년 미만이면 급여명세서로 대신할 수 있어요.',
      issuer: '홈택스',
    },
    {
      id: 'worker-qualification',
      name: '건강보험 자격득실확인서',
      hint: '국민건강보험공단',
      description:
        '국민건강보험공단 앱, 홈페이지, 정부24에서 받아요. 언제부터 이 회사에 다녔는지 확인하는 서류예요.',
      issuer: '국민건강보험공단',
    },
    {
      id: 'worker-premium',
      name: '건강보험료 납부확인서',
      hint: '최근 3개월',
      description:
        '국민건강보험공단에서 받아요. 최근 3개월 동안 보험료를 냈는지 보고, 소득 수준을 가늠하는 데도 써요.',
      issuer: '국민건강보험공단',
    },
  ],
  사업자: [
    {
      id: 'owner-registration',
      name: '사업자등록증명',
      hint: '홈택스 발급',
      description: '홈택스에서 바로 발급돼요. 사업을 실제로 하고 있다는 증명이에요.',
      issuer: '홈택스',
    },
    {
      id: 'owner-vat',
      name: '부가가치세 과세표준증명',
      hint: '최근 1년',
      description: '홈택스에서 받아요. 최근 1년 매출 규모를 보여줘요.',
      issuer: '홈택스',
    },
    {
      id: 'owner-income',
      name: '소득금액증명원',
      hint: '종합소득세 신고분',
      description:
        '홈택스에서 받아요. 종합소득세 신고를 마친 내용이 있어야 발급돼요. 신고 전이라면 발급이 안 될 수 있어요.',
      issuer: '홈택스',
    },
    {
      id: 'owner-lease',
      name: '사업장 임대차계약서',
      hint: '해당하는 경우',
      description: '가게나 사무실을 빌려서 쓰는 경우에만 필요해요. 사업장이 자기 건물이면 내지 않아요.',
    },
    {
      id: 'owner-tax',
      name: '국세·지방세 납세증명서',
      hint: '세금 체납 확인',
      description: '세금을 밀리지 않았는지 보는 서류예요.',
      issuer: '정부24',
    },
  ],
  프리랜서: [
    {
      id: 'free-contract',
      name: '위촉계약서 또는 사업소득 원천징수영수증',
      hint: '최근 1년',
      description:
        '3.3%를 떼고 돈을 받는 일을 했다는 증명이에요. 최근 1년 치가 필요해요. 계약서는 일을 맡긴 곳에서, 영수증은 홈택스에서 받아요.',
      issuer: '홈택스',
    },
    {
      id: 'free-tax-return',
      name: '종합소득세 신고서',
      hint: '홈택스',
      description: '홈택스에서 받아요. 1년 동안 번 돈을 직접 신고한 서류예요.',
      issuer: '홈택스',
    },
    {
      id: 'free-income',
      name: '소득금액증명원',
      hint: '홈택스·주민센터',
      description: '홈택스에서 받아요. 신고한 소득을 국세청이 확인해 주는 서류예요.',
      issuer: '홈택스',
    },
    {
      id: 'free-premium',
      name: '건강보험료 납부확인서',
      hint: '최근 3개월',
      description: '국민건강보험공단에서 받아요. 보험료를 꾸준히 냈는지로 소득 수준을 가늠해요.',
      issuer: '국민건강보험공단',
    },
    {
      id: 'free-deposit',
      name: '통장 입금내역',
      hint: '최근 입금 내역',
      description: '은행 앱에서 받아요. 일한 대가가 꾸준히 들어왔는지 보여줘요.',
    },
  ],
  '알바/계약직': [
    {
      id: 'part-contract',
      name: '근로계약서 또는 재직증명서',
      hint: '회사 발급',
      description: '지금 일하는 곳과 일하는 조건을 확인하는 서류예요. 일하는 곳에서 받아요.',
    },
    {
      id: 'part-payslip',
      name: '급여명세서',
      hint: '최근 3개월',
      description: '일하는 곳에서 받아요. 최근 3개월 동안 받은 돈을 보여줘요.',
    },
    {
      id: 'part-deposit',
      name: '통장 입금내역',
      hint: '최근 3개월 입금 내역',
      description: '은행 앱에서 받아요. 최근 3개월 동안 급여가 꾸준히 들어왔는지 보여줘요.',
    },
    {
      id: 'part-qualification',
      name: '건강보험 자격득실확인서',
      hint: '국민건강보험공단',
      description: '국민건강보험공단 앱, 홈페이지, 정부24에서 받아요. 건강보험에 직장가입자로 가입했는지, 언제부터 다녔는지 확인하는 서류예요.',
      issuer: '국민건강보험공단',
    },
  ],
  '학생/취준생': [
    {
      id: 'youth-enrollment',
      name: '재학증명서 또는 졸업증명서',
      hint: '학교 발급',
      description: '학교 홈페이지나 증명서 발급기에서 받아요. 학생인지 졸업했는지 확인하는 서류예요.',
    },
    {
      id: 'youth-income',
      name: '소득금액증명원',
      hint: '소득이 없으면 사실증명',
      description:
        '홈택스에서 받아요. 소득이 없다면 ‘소득이 없다’는 사실을 증명하는 서류로 대신해요.',
      issuer: '홈택스',
    },
    {
      id: 'youth-family',
      name: '가족관계증명서',
      hint: '필요한 경우',
      description: '정부24에서 받아요. 부모님 정보가 필요한 상품일 때만 내요.',
      issuer: '정부24',
    },
    {
      id: 'youth-parttime',
      name: '아르바이트 급여명세서',
      hint: '소득이 있는 경우',
      description: '소득이 조금이라도 있다면 필요해요. 일하는 곳에서 받아요.',
    },
  ],
  '주부/무소득': [
    {
      id: 'home-noincome',
      name: '소득이 없다는 사실증명',
      hint: '본인 소득이 없는 경우',
      description: '홈택스에서 ‘신고사실없음’ 사실증명으로 받아요. 소득이 없으면 소득금액증명원이 나오지 않아서 이 서류로 대신 내요.',
      issuer: '홈택스',
    },
    {
      id: 'home-qualification',
      name: '건강보험 자격득실확인서',
      hint: '국민건강보험공단',
      description: '국민건강보험공단 앱, 홈페이지, 정부24에서 받아요. 건강보험에 직장가입자, 지역가입자, 피부양자 중 어떤 자격인지 확인하는 서류예요.',
      issuer: '국민건강보험공단',
    },
    {
      id: 'home-family',
      name: '가족관계증명서',
      hint: '정부24에서 발급',
      description: '정부24에서 받아요. 가족 구성을 확인하는 서류예요.',
      issuer: '정부24',
    },
    {
      id: 'home-spouse',
      name: '배우자 재직, 소득 증빙',
      hint: '배우자 소득 합산 시',
      description: '배우자의 소득을 합쳐서 심사받을 때만 내요. 배우자의 직장인 또는 사업자 서류를 그대로 내요. 상품에 따라 합산이 안 되기도 하니 금융회사에 먼저 확인하세요.',
    },
  ],
  '농/어업인': [
    {
      id: 'farm-registration',
      name: '농업경영체 등록확인서',
      hint: '농업인인 경우',
      description: '정부24나 가까운 읍면동에서 받아요. 농업경영체에 등록한 농업인이라는 것과 농지 면적 같은 경영 정보를 확인하는 서류예요.',
      issuer: '정부24',
    },
    {
      id: 'farm-fishery',
      name: '어업경영체 등록확인서',
      hint: '어업인인 경우',
      description: '어업경영체에 등록한 어업인이라는 것을 확인하는 서류예요. 발급 방법은 금융회사 안내를 확인하세요.',
    },
    {
      id: 'farm-income',
      name: '소득금액증명원',
      hint: '홈택스에서 발급',
      description: '홈택스에서 받아요. 농업, 어업으로 번 소득을 국세청이 확인해 주는 서류예요.',
      issuer: '홈택스',
    },
    {
      id: 'farm-land',
      name: '농지원부 또는 축산업등록증',
      hint: '금융회사가 요구하는 경우',
      description:
        '농업에 종사하는지 확인하는 서류 중 하나예요. 농지를 가지고 있으면 농지원부, 가축을 키우면 가축사육신고확인서(축산업등록증)를 내요. 농업경영체 등록확인서 대신 인정되기도 하니 금융회사에 먼저 확인하세요.',
      issuer: '정부24',
    },
  ],
  전월세: [
    {
      id: 'rent-contract',
      name: '임대차계약서',
      hint: '확정일자 받은 것',
      description:
        '집주인과 쓴 계약서 사본이에요. 확정일자는 주민센터나 인터넷등기소에서 받아요.',
    },
    {
      id: 'rent-deposit',
      name: '계약금 영수증',
      hint: '보증금의 5% 이상',
      description:
        '보증금의 5% 이상 낸 증거예요. 이체 내역으로 대신할 수 있는지는 금융회사에 확인하세요.',
    },
    {
      id: 'rent-income',
      name: '재직·소득 증빙',
      hint: '직장인·사업자 서류',
      description: '위에 있는 직장인 또는 사업자 서류를 그대로 내요.',
    },
    {
      id: 'rent-family',
      name: '가족관계증명서',
      hint: '배우자 소득 합산 시',
      description: '정부24에서 받아요. 배우자 소득을 합쳐서 심사받을 때만 내요.',
      issuer: '정부24',
    },
    {
      id: 'rent-marriage',
      name: '혼인관계증명서',
      hint: '신혼부부·배우자 소득 합산 시',
      description: '정부24에서 받아요. 배우자 소득을 합산하거나 신혼부부 상품일 때 필요해요.',
      issuer: '정부24',
    },
  ],
}

// [서류에 맞는 상품 찾기]: 유형별로 /search에 거는 필터 (주소 값 이름 = 상세 검색 필터 key, 값 = 칩 글자)
// 지원 대상 칩 값은 DB가 정한 7개 (제한 없음, 저신용/서민, 직장인, 사업자, 청년/학생, 특별 지원 대상, 기타) 중에서 고름
//   알바/계약직 → 직장인 (근로자) / 주부/무소득 → 저신용/서민 (저소득) / 농/어업인 → 특별 지원 대상 (어업인, 귀어)
export const DOC_SEARCH_FILTER = {
  직장인: { key: 'target', value: '직장인' },
  사업자: { key: 'target', value: '사업자' },
  프리랜서: { key: 'target', value: '제한 없음' },
  '알바/계약직': { key: 'target', value: '직장인' },
  '학생/취준생': { key: 'target', value: '청년/학생' },
  '주부/무소득': { key: 'target', value: '저신용/서민' },
  '농/어업인': { key: 'target', value: '특별 지원 대상' },
  전월세: { key: 'purpose', value: '전월세' },
}

// 정해진 유형만 인정 (브라우저 저장소나 주소는 누구나 고칠 수 있으므로, 아니면 기본값 '직장인')
export function getSafeDocType(type) {
  return DOC_TYPES.includes(type) ? type : DOC_TYPE_DEFAULT
}

// 상품 상세 창에서 넘어올 때 처음 보여 줄 유형 (CM-07 → HP-05). 맞는 것이 없으면 null (마지막에 고른 유형 그대로)
// 맞춤 추천 직업 코드 8개(JOB_OPTIONS) → 유형
const JOB_DOC_TYPE = {
  OFFICE: '직장인',
  BIZ: '사업자',
  FREELANCER: '프리랜서',
  STUDENT: '학생/취준생',
  PART_TIME: '알바/계약직',
  HOMEMAKER: '주부/무소득',
  NO_INCOME: '주부/무소득',
  FARM: '농/어업인',
}
// 상품 찾기 지원 대상 칩 → 유형. 유형 하나로 정할 수 있는 칩만 (제한 없음, 저신용/서민 등은 직업을 알 수 없어 뺌)
const TARGET_DOC_TYPE = { 직장인: '직장인', 사업자: '사업자', '청년/학생': '학생/취준생' }

export function getDocTypeByJob(job) {
  return Object.hasOwn(JOB_DOC_TYPE, job ?? '') ? JOB_DOC_TYPE[job] : null
}

// targets, purposes: 상품 찾기 주소의 target, purpose 값 목록. 지원 대상이 여러 유형이면 정하지 않음, 지원 대상으로 못 정하고 용도가 전월세면 '전월세'
export function getDocTypeBySearch(targets, purposes) {
  const matched = targets.filter((target) => Object.hasOwn(TARGET_DOC_TYPE, target))
  const types = [...new Set(matched.map((target) => TARGET_DOC_TYPE[target]))]
  if (types.length === 1) return types[0]
  if (types.length === 0 && purposes.includes('전월세')) return '전월세'
  return null
}

// 한 유형이 내는 서류 전체: 공통 서류 + 유형 서류
export function getDocList(type) {
  return [...DOC_COMMON, ...DOC_BY_TYPE[getSafeDocType(type)]]
}

// 브라우저에서 읽은 체크 { 유형: { 서류 id: true } }에서 정해진 유형, 그 유형에 있는 서류 id만 남김
// 예전 모양 { 서류 id: true }(유형 구분 없음)은 마지막에 고른 유형(docType)의 체크로 옮김
export function sanitizeDocChecks(checks, docType) {
  if (!checks || typeof checks !== 'object') return {}
  const isOldShape = Object.values(checks).some((value) => value === true)
  const source = isOldShape ? { [getSafeDocType(docType)]: checks } : checks
  const result = {}
  DOC_TYPES.forEach((type) => {
    const ids = getDocList(type)
      .map((doc) => doc.id)
      .filter((id) => source[type]?.[id] === true)
    if (ids.length > 0) result[type] = Object.fromEntries(ids.map((id) => [id, true]))
  })
  return result
}

// 준비 현황: { total 서류 수, done 체크한 수, percent 0~100 정수 }
// checks: 그 유형의 체크 { 서류 id: true }. 남은 옛 서류 id는 세지 않는다. 서류가 0개여도 0으로 나누지 않는다.
export function getDocProgress(type, checks) {
  const list = getDocList(type)
  const done = list.filter((doc) => checks?.[doc.id] === true).length
  const total = list.length
  return { total, done, percent: total === 0 ? 0 : Math.round((done / total) * 100) }
}

// 응원 문구 (위에서부터 먼저 맞는 것)
export function getDocCheer(done, total) {
  if (total > 0 && done >= total) return '준비 끝! 서류가 다 모였어요 🎉'
  if (done === 0) return '하나씩 체크해 보세요'
  if (done === 1) return '좋아요, 첫 서류 준비 완료!'
  if (done === total - 1) return '거의 다 왔어요, 조금만 더!'
  if (done / total >= 0.5) return '벌써 절반 넘게 왔어요'
  return '차곡차곡 잘 쌓이고 있어요'
}
