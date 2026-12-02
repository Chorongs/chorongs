import api from './axiosInstance'

// 관리자 API (API-29~36, 39, 45~49, 54, 60~66, 68, 69). 본문 { success, data }의 data만 꺼내 돌려준다. 204는 본문 없음
// 목록 응답은 PageInfo { list, total, page, size } (page는 1부터, 화면은 total로 쪽 수를 셈)

// 데이터 서버(FastAPI)가 꺼져 Spring이 503을 줄 때 관리자 화면 안내 (관리자 화면 실패 글은 adminErrorText로 이 안내를 씀)
export const SERVICE_DOWN_TEXT = '잠시 뒤 다시 시도해 주세요. 계속 안 되면 관계자에게 알려 주세요'
export const isServiceDown = (error) => error?.response?.status === 503
// 실패 문구: 503이면 SERVICE_DOWN_TEXT, 아니면 서버 문구, 없으면 fallback
export const adminErrorText = (error, fallback) =>
  isServiceDown(error) ? SERVICE_DOWN_TEXT : (error?.response?.data?.message ?? fallback)
// 상품 값 창 (미리 보기, 반영 이력 상품, 신고 상품 전체 값) 실패 글: 데이터 서버가 꺼졌으면 관계자 안내를 붙임
export const productValueFailText = (isDown) =>
  isDown ? `상품 값을 불러오지 못했어요. ${SERVICE_DOWN_TEXT}` : '상품 값을 불러오지 못했어요'
// 갱신 결과를 반영할 수 있는 24시간이 지났을 때 (갱신 진행 확인, 반영 409)
export const IMPORT_EXPIRED_TEXT = '갱신한 지 24시간이 지났어요. 다시 갱신해 주세요'
// CSV 내려받기 실패 알림 (반영 이력, 신고 상품, 활동 기록)
export const CSV_FAIL_TEXT = '내려받지 못했어요. 다시 시도해 주세요'

// API-29 ① 관리자 토큰 요청 (204, 토큰 메일 발송)
export async function postAdminToken(email) {
  await api.post('/api/admin/auth/token', { email })
}

// API-29 ② 토큰 로그인 → AdminResponseDTO (관리자 정보, 만료 시각 expiresAt)
export async function postAdminLogin(email, token) {
  const response = await api.post('/api/admin/auth', { email, token })
  return response.data.data
}

// API-30 관리자 세션 확인 → AdminResponseDTO (401이면 인증 안 됨)
export async function getAdminSession() {
  const response = await api.get('/api/admin/auth')
  return response.data.data
}

// API-30 관리자 세션 해제 (204)
export async function deleteAdminSession() {
  await api.delete('/api/admin/auth')
}

// API-31 게시 상품 현황 → CatalogResponseDTO (sourceCounts, currentVersion, lastUpdatedAt, 개수 3개)
export async function getCatalog() {
  const response = await api.get('/api/admin/catalog')
  return response.data.data
}

// API-32 최신 상품 갱신 시작: sources (KINFA, FSS 중 1~2개) → ImportStatusResponseDTO (jobId만 채움). 이걸 눌렀을 때만 외부 API 전체 수집
export async function postImport(sources) {
  const response = await api.post('/api/admin/imports', { sources })
  return response.data.data
}

// API-33 갱신 진행, 비교 결과 → ImportStatusResponseDTO (jobId, jobStatus, baseVersion, createdAt, finishedAt, sourceResults, items)
// timeoutMs (선택): 이 시간 안에 응답이 없으면 실패로 끝냄 (진행 확인이 응답 없는 요청에 묶이지 않게)
export async function getImport(jobId, timeoutMs) {
  const response = await api.get(`/api/admin/imports/${jobId}`, timeoutMs ? { timeout: timeoutMs } : undefined)
  return response.data.data
}

// API-33 가장 최근 작업 ([최신 상품 불러오기]: 반영 대기 테이블을 DB에서 읽음, 열 때 이어 보기. 작업이 없으면 404) → ImportStatusResponseDTO (finishedAt = 적재 시각)
export async function getLatestImport() {
  const response = await api.get('/api/admin/imports/latest')
  return response.data.data
}

// API-60 바뀐 상품 1개 미리 보기 → ImportItemResponseDTO (itemId, diffType, productId, changedFields, before, after. before, after 키는 DB 칼럼 이름)
export async function getImportItem(jobId, itemId) {
  const response = await api.get(`/api/admin/imports/${jobId}/items/${itemId}`)
  return response.data.data
}

// API-34 사이트에 반영: { itemIds, baseVersion (API-33 응답 값 그대로) } → PublishResponseDTO (version)
export async function postPublish(jobId, body) {
  const response = await api.post(`/api/admin/imports/${jobId}/publish`, body)
  return response.data.data
}

// API-35 반영 이력: { actionType (없으면 전체), page (1부터) } → PageInfo<HistoryResponseDTO> (한 쪽 12건)
export async function getVersions(params) {
  const response = await api.get('/api/admin/catalog/versions', { params })
  return response.data.data
}

// API-62 이력 1건에서 바뀐 상품 목록 → HistoryProductResponseDTO[] (productId, productName, companyName, productStatus (지금), changeType, beforeData null)
export async function getVersionProducts(historyId) {
  const response = await api.get(`/api/admin/catalog/versions/${historyId}/products`)
  return response.data.data
}

// API-63 이력 1건에서 상품 1개 → HistoryProductResponseDTO (beforeData = 바뀌기 전 값 JSON 글, 신규는 null)
export async function getVersionProduct(historyId, productId) {
  const response = await api.get(`/api/admin/catalog/versions/${historyId}/products/${productId}`)
  return response.data.data
}

// API-54 되돌리기 미리보기: historyId → RollbackPreviewResponseDTO (cancelCount, changedProductCount, unhiddenReportCount, baseVersion)
export async function getRollbackPreview(historyId) {
  const response = await api.get('/api/admin/catalog/rollback-preview', { params: { historyId } })
  return response.data.data
}

// API-36 반영 되돌리기: { historyId, baseVersion (미리보기 응답 값 그대로) } → PublishResponseDTO (version)
export async function postRollback(body) {
  const response = await api.post('/api/admin/catalog/rollback', body)
  return response.data.data
}

// API-45 ① 가입 인증 토큰 요청: { email, name } (204)
export async function postJoinToken(body) {
  await api.post('/api/admin/join/token', body)
}

// API-45 ② 가입 신청: { email, name, token } → AdminJoinResponseDTO (adminStatus: ACTIVE 첫 관리자 바로 로그인 / PENDING 승인 대기)
export async function postJoin(body) {
  const response = await api.post('/api/admin/join', body)
  return response.data.data
}

// API-46 관리자 목록: status (PENDING 승인 대기, ACTIVE 정상) → AdminResponseDTO 목록
export async function getAdmins(status) {
  const response = await api.get('/api/admin/admins', { params: { status } })
  return response.data.data
}

// API-46 승인: role (APPROVER, MANAGER) (204)
export async function postAdminApprove(adminId, role) {
  await api.post(`/api/admin/admins/${adminId}/approve`, { role })
}

// API-46 역할 바꾸기 (204)
export async function patchAdminRole(adminId, role) {
  await api.patch(`/api/admin/admins/${adminId}/role`, { role })
}

// API-46 잠금 풀기 (204)
export async function postAdminUnlock(adminId) {
  await api.post(`/api/admin/admins/${adminId}/unlock`)
}

// API-46 가입 거절 (승인 대기만, 204 / 이미 승인됨 409 / 이미 지워짐 404)
export async function postAdminReject(adminId) {
  await api.post(`/api/admin/admins/${adminId}/reject`)
}

// API-46 해제 (정상 관리자만, 204)
export async function deleteAdmin(adminId) {
  await api.delete(`/api/admin/admins/${adminId}`)
}

// API-47 내 계정 → AdminResponseDTO
export async function getAdminMe() {
  const response = await api.get('/api/admin/me')
  return response.data.data
}

// API-47 관리자 탈퇴: email (내 이메일, 확인용) (204)
export async function deleteAdminMe(email) {
  await api.delete('/api/admin/me', { data: { email } })
}

// API-48 자동 판매 종료 목록: { filter (UNCHECKED, KEEP, REOPEN), page (1부터) } → PageInfo<AutoClosedResponseDTO> (한 쪽 20건)
export async function getAutoClosed(params) {
  const response = await api.get('/api/admin/auto-closed', { params })
  return response.data.data
}

// API-48 자동 판매 종료 처리: { productIds (최대 100개), action (KEEP 확인, REOPEN 다시 게시) } (204)
export async function patchAutoClosed(body) {
  await api.patch('/api/admin/auto-closed', body)
}

// API-39 신고 상품 목록: { filter (OPEN 처리 대기, DONE, HIDDEN), page (1부터) } → AdminReportListResponseDTO
// { products [productId, productName, companyName, productStatus, totalCount (전체 신고 수), receivedCount, typeCounts (사유별, 처리한 것 포함), lastReportedAt, priority, lastResult, lastHandledAt, graceDaysLeft], total, page, size (20) }
export async function getReports(params) {
  const response = await api.get('/api/admin/reports', { params })
  return response.data.data
}

// API-39 신고 상품 열기 → AdminReportDetailResponseDTO
// { productId, productName, companyName, productStatus, rateMin, rateMax, limitAmount, termMax, discloseEnd, source, reports [reportId, reportType, content, createdAt, memberId (탈퇴 회원 null)] }
export async function getReport(productId) {
  const response = await api.get(`/api/admin/reports/${productId}`)
  return response.data.data
}

// API-39 신고 상품 처리: { result (OK, FIX, CLOSE), memo, keepHidden (FIX만), lastReportId } (204)
export async function patchReport(productId, body) {
  await api.patch(`/api/admin/reports/${productId}`, body)
}

// API-49 상품 숨기기, 다시 보이기: { status (HIDDEN, ON), memo (신고 없는 상품을 숨길 때 필수) } (204)
export async function patchProductStatus(productId, body) {
  await api.patch(`/api/admin/products/${productId}/status`, body)
}

// API-61 상품 1개 전체 값 (신고 상품 확인, 숨김 상품 포함) → { 칼럼 이름: 값, tags, rates, dcls_month } (API-60 before와 같은 모양)
export async function getAdminProduct(productId) {
  const response = await api.get(`/api/admin/products/${productId}`)
  return response.data.data
}

// API-64 관리자 활동 기록 (승인권자만): { type (없으면 전체), page (1부터) } → PageInfo (20건)
// list [actedAt, adminId, adminName (null 탈퇴한 관리자), activityType, historyId, productId, productName, resultCode, itemCount, targetAdminId, targetAdminName, memo]
export async function getAdminActivities(params) {
  const response = await api.get('/api/admin/admins/activities', { params })
  return response.data.data
}

// API-65 CSV 내려받기: 서버가 만든 CSV 파일을 받아 브라우저에 '이름_오늘날짜.csv'로 저장 (엑셀에서 바로 열림)
async function downloadCsv(path, params, name) {
  const response = await api.get(path, { params, responseType: 'blob' })
  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}_${new Date().toLocaleDateString('sv-SE')}.csv` // sv-SE = 'yyyy-MM-dd'
  link.click()
  // 바로 지우면 일부 브라우저가 저장을 시작하기 전에 주소가 사라짐 → 조금 뒤에 지움
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// API-65 신고 상품 목록 CSV: filter (지금 칩)
export function downloadReportsCsv(filter) {
  return downloadCsv('/api/admin/reports/export', { filter }, '신고_상품_목록')
}

// API-65 반영 이력 CSV: actionType (지금 칩, 전체면 없음)
export function downloadVersionsCsv(actionType) {
  return downloadCsv('/api/admin/catalog/versions/export', { actionType }, '반영_이력')
}

// API-65 관리자 활동 기록 CSV (승인권자만): type (지금 칩, 전체면 없음)
export function downloadActivitiesCsv(type) {
  return downloadCsv('/api/admin/admins/activities/export', { type }, '관리자_활동_기록')
}

// API-66 용어 추가 요청 목록: { page (1부터) } → PageInfo (20건, 요청 많은 순)
// list [requestId, termWord, requestCount, createdAt, lastRequestedAt, inDictionary (사전 용어에 같은 단어가 있으면 true)]
export async function getTermRequests(params) {
  const response = await api.get('/api/admin/term-requests', { params })
  return response.data.data
}

// API-66 고른 용어 추가 요청 지우기: requestIds (1개부터 100개까지) (204)
export async function deleteTermRequests(requestIds) {
  await api.delete('/api/admin/term-requests', { data: { requestIds } })
}

// API-68 도움말 의견 목록: { page (1부터) } → PageInfo (20건, 최신순)
// list [questionId, content (의견 글), member (회원이 보냈으면 true), createdAt]
export async function getQuestions(params) {
  const response = await api.get('/api/admin/questions', { params })
  return response.data.data
}

// API-68 고른 도움말 의견 지우기: questionIds (1개부터 100개까지) (204)
export async function deleteQuestions(questionIds) {
  await api.delete('/api/admin/questions', { data: { questionIds } })
}

// API-69 도움말 평가 현황: { type (FAQ, TERM, TIP), page (1부터) } → PageInfo (20건, 별로예요 많은 순)
// list [helpId, helpType, helpNo, title, helpfulCount (도움돼요), unhelpfulCount (별로예요), openCount (연 횟수, 자주 묻는 질문만)]
export async function getHelpStats(params) {
  const response = await api.get('/api/admin/help-stats', { params })
  return response.data.data
}
