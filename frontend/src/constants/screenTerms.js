// 화면별 도우미 용어 3개 (LY-11 HelperContextTerms): 주소를 보고 고름
// 용어 이름은 용어 목록(API-10)의 이름과 같아야 설명을 붙여 보여 준다.
// TODO(API-10, CHORONG-62 장재영): 서버 용어 이름과 맞는지 확인 (시안 용어 이름 기준으로 적음)

// 맞는 주소가 없을 때 쓰는 기본 용어 3개 (맞춤 추천 화면과 같음)
export const DEFAULT_SCREEN_TERMS = ['DSR', '신용점수', '정책·서민금융']

// path: 이 주소와 그 하위 주소에 씀 / isExact: true면 그 주소일 때만 (예: 홈 '/')
// 더 긴 path가 먼저 맞도록 긴 것부터 적는다
export const SCREEN_TERMS = [
  { path: '/calc/change', terms: ['대환대출', '중도상환수수료', '원리금균등상환'] },
  { path: '/calc/dsr', terms: ['DSR', 'DTI', '신용점수'] },
  { path: '/calc/home', terms: ['LTV', 'DTI', 'DSR'] },
  { path: '/calc', terms: ['원리금균등상환', '거치기간', '중도상환수수료'] },
  { path: '/diagnosis/habit', terms: ['50/30/20 규칙', '비상금', '고정 지출'] },
  { path: '/diagnosis', terms: ['신용점수', '연체이자', 'DSR'] },
  { path: '/search', terms: ['1금융권 · 2금융권', '대환대출', '정책·서민금융'] },
  { path: '/compare', terms: ['최저 금리', '중도상환수수료', '원리금균등상환'] },
  { path: '/ranking', terms: ['최저 금리', '한도', '인터넷은행'] },
  { path: '/my', terms: ['대환대출', '중도상환수수료', '최저 금리'] },
  { path: '/recommend', terms: DEFAULT_SCREEN_TERMS },
  { path: '/', isExact: true, terms: DEFAULT_SCREEN_TERMS },
]
