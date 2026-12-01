import api from './axiosInstance'

// 도움말 (API-10~12, 40, 42, 43). 본문 { success, data }의 data만 꺼내 돌려준다. 204는 본문이 없어 돌려주는 값이 없다.
// 목록 한 줄(HelpContentResponseDTO): helpId, helpNo, category, title, content, keywords, summary, openCount (종류에 따라 빈 칸은 null)

// API-10 용어 목록
export async function getTerms() {
  const response = await api.get('/api/help/terms')
  return response.data.data
}

// API-11 자주 묻는 질문
export async function getFaqs() {
  const response = await api.get('/api/help/faqs')
  return response.data.data
}

// API-11 질문 연 횟수 +1 ({id} = helpId)
export async function postFaqOpen(helpId) {
  await api.post(`/api/help/faqs/${helpId}/open`)
}

// API-12 금융 TIP
export async function getTips() {
  const response = await api.get('/api/help/tips')
  return response.data.data
}

// API-40 의견 남기기 (content 4~300자, 201)
export async function postQuestion(content) {
  await api.post('/api/help/questions', { content })
}

// API-42 도움말 평가 (회원 전용). type 'FAQ' | 'TERM' | 'TIP', targetKey = helpId, vote 'UP' | 'DOWN', cancel true면 취소
// 다른 값으로 바꿀 때는 새 값만 보내면 서버가 바꿈
export async function postFeedback({ type, targetKey, vote, cancel }) {
  await api.post('/api/help/feedback', { type, targetKey, vote, cancel })
}

// 내가 누른 평가 전체 (회원 전용): [{ type, targetKey, vote }]
// TODO(HELP-06, CHORONG-62 장재영): 서버에 아직 없음. 요청서(63-백엔드_요청서)대로 만든 것이라 서버가 올라오면 주소, 모양 확인
export async function getMyFeedback() {
  const response = await api.get('/api/me/help-feedback')
  return response.data.data
}

// API-43 용어 추가 요청 (word 30자까지)
export async function postTermRequest(word) {
  await api.post('/api/help/term-requests', { word })
}
