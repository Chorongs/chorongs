import { IMPORT_KEEP_HOURS } from '../constants/options'
import { parseDateTime } from './format'

// 상품 갱신 결과 (AD-04, AD-05) 판단: 화면(ImportPanel, ImportDiff)이 같이 씀

// 기준 버전이 있는 결과인지 (첫 상품 게시 전에 갱신한 결과는 없어서 반영할 수 없음)
export const hasBaseVersion = (job) => job?.baseVersion !== null && job?.baseVersion !== undefined

// 갱신한 지 hours시간 안인지 (finishedAt 'yyyy-MM-dd HH:mm', 읽을 수 없으면 아님). now: 지금 시각 (ms)
export function isRecent(finishedAt, hours, now = Date.now()) {
  const time = parseDateTime(finishedAt)
  return !Number.isNaN(time) && now - time < hours * 60 * 60 * 1000
}

// 다시 갱신하지 않고 써도 되는 결과인지 (작업이 없으면 아님): 반영 전(DONE, 24시간이 지나면 서버가 EXPIRED로 바꿈), 기준 버전 = 지금 사이트 버전, 고른 출처를 모두 받아 옴
//   또는 반영까지 마친 결과(PUBLISHED)라도 갱신한 지 24시간 안이고 고른 출처를 모두 받아 옴 (그 뒤로 출처가 그대로면 새로 받을 게 없음)
export function isReusable(job, currentVersion, sources, now = Date.now()) {
  if (!job) return false
  const hasAllSources = sources.every((source) =>
    (job?.sourceResults ?? []).some((result) => result.source === source && result.success),
  )
  if (!hasAllSources) return false
  if (job.jobStatus === 'PUBLISHED') return isRecent(job.finishedAt, IMPORT_KEEP_HOURS, now)
  return job.jobStatus === 'DONE' && hasBaseVersion(job) && job.baseVersion === currentVersion
}
