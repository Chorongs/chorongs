import api from './axiosInstance'

// 도움말 (API-10~12, 43). 본문 { success, data }의 data만 꺼내 돌려준다. 204는 본문이 없어 돌려주는 값이 없다.
// 목록 한 줄(HelpContentResponseDTO): helpId, helpNo, category, title, content, keywords, summary, openCount (종류에 따라 빈 칸은 null)
// TODO(API-40, 42, CHORONG-63 김채희): 질문 남기기(postQuestion), 도움말 평가(postFeedback)는 2차 화면을 만들 때 추가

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

// API-43 용어 추가 요청 (word 30자까지)
export async function postTermRequest(word) {
  await api.post('/api/help/term-requests', { word })
}
