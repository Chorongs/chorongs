import { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { IMPORT_KEEP_HOURS, IMPORT_SOURCE_OPTIONS } from '../../constants/options'
import { Button, DialogActions, DialogNote, DialogTitle, InlineError } from '../../styles/common'
import { formatDateTime, formatDeadline, formatNumber, parseDateTime } from '../../utils/format'
import { hasBaseVersion, isReusable } from '../../utils/importJob'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Modal from '../ui/Modal'
import { RetryStatus, StepHead } from './AdminList'

// AD-04 최신 상품 불러오기, 갱신 (①): 현황 4칸 (API-31) / [최신 상품 불러오기] + 안내 / 출처 카드 2개 / [최신 상품 갱신하기] + 진행 문구
// [최신 상품 불러오기] → API-33 latest (갱신해 둔 결과를 서버 DB에서 읽기만, 외부 API 안 부름, 몇 초): 갱신을 눌러 놓고 2분을 기다리지 않거나
//   다른 관리자가 갱신한 결과를 바로 보려고 씀. DONE이면 ②에 넘기고 ②로 스크롤 / RUNNING → 진행 확인을 이어서 (끝나면 ②에 바로)
//   404 → '아직 갱신한 결과가 없어요. 지금 사이트 상품(vN)은 그대로예요…' / DONE인데 baseVersion 없음 → 다시 갱신 안내
//   PUBLISHED(이미 반영), EXPIRED(24시간 지남) → 안내 + ②에 읽기 전용으로 넘김 (반영한 항목은 서버에서 빠져 남은 항목만, 반영한 상품은 반영 이력)
// [최신 상품 갱신하기] → API-32 (jobId, 이걸 눌렀을 때만 외부 API 전체 수집, 2분 안팎, 서버 뒤에서) → 1초마다 진행 확인 (API-33, 최대 15분 안에서)
//   → DONE이면 그 작업을 바로 ②(ImportDiff)에 넘김 (목록, 선택, ②로 스크롤). 갱신을 시작하면 ②의 옛 목록은 비움
// 열 때 최근 작업 (API-33 latest): 현황에 '마지막 갱신 finishedAt' (결과가 있는 작업만, 실패는 뺌), RUNNING이면 진행 확인을 이어서, DONE(반영 전 결과)이면 ②에 바로 보여 줌 (스크롤은 안 함)
//   RUNNING이어도 시작한 지 15분이 지났으면 진행 확인 대신 바로 시간 초과 안내 (열 때, [최신 상품 불러오기], [최신 상품 갱신하기] 모두. 방금 받은 최근 작업이 서버에 물어본 결과)
//   시작한 지 30분이 넘은 RUNNING은 서버가 읽을 때 FAILED로 정리해 줌 (데이터 서버가 갱신 중에 꺼져 남은 작업도 그 뒤 새로 갱신할 수 있음)
//   그 밖의 상태(404, 반영함, 24시간 지남, 실패)는 평소 화면
//   DONE인데 baseVersion이 없음(첫 상품 게시 전에 갱신한 결과, 반영하면 400) → ②에 안 넘기고 다시 갱신 안내
//   누를 때 최근 작업을 먼저 봄: 고른 출처를 모두 받아 온 결과이고, 반영 전(DONE)이면서 기준 버전이 지금 사이트 버전과 같거나
//   반영까지 마친 결과(PUBLISHED)이면서 갱신한 지 24시간 안이면
//   바로 갱신하지 않고 확인 창 ([결과 불러오기] = [최신 상품 불러오기]와 같음 / [그래도 다시 갱신하기]) (받을 게 없는데 2분을 쓰지 않게)
// 진행 중 [기다리지 않기] → 두 버튼, 출처 잠금만 풂 (서버 갱신과 진행 확인, 초는 계속, 취소 아님). 끝나면 ②에 넣지 않고 [최신 상품 불러오기] 안내
//   그 뒤 두 버튼 모두 서버가 아직 갱신 중이면 새로 시작하지 않고 다시 지켜봄 (잠금)
// 출처 0개 → 갱신 버튼 잠금 / 409 → '이미 갱신하는 중' / FAILED → 실패 문구 + 버튼 다시 열림 / 화면 떠나면 진행 확인 멈춤 (useEffect 정리)
// 데이터 서버가 꺼짐(503) → 관계자 안내 (adminErrorText). 진행 확인 중이면 안내를 띄운 채 계속 확인하고, 다시 응답하면 안내를 지움
// 이 단계는 사이트 안 바뀜. 매일 자동 수집 없음 (갱신 버튼으로만)
// 현황은 AdminPage가 불러와 props로 (catalog, catalogStatus, onReloadCatalog). 메뉴 개수와 같은 응답 (CatalogResponseDTO)
const POLL_MS = 1000
const POLL_TIMEOUT_MS = 10 * 1000 // 진행 확인 요청 1번의 응답 제한 (DB만 읽어 보통 1초 안)
const MAX_WAIT_MS = 15 * 60 * 1000 // 15분 (금감원 공시 API를 쪽마다 받아 2분 안팎 걸림. 외부 API가 느린 날을 생각해 넉넉히)
const FAILED_TEXT = '갱신에 실패했어요. 다시 갱신해 주세요'
const WAIT_OVER_TEXT = '진행 확인 시간이 지났어요. 갱신을 시작한 지 30분이 지나면 다시 갱신할 수 있어요'
// 불러올 갱신 결과가 없을 때: 사이트에 이미 게시한 버전(현황 currentVersion)과 헷갈리지 않게 둘을 나눠 알림
const noJobText = (version) =>
  version != null
    ? `아직 갱신한 결과가 없어요. 지금 사이트 상품(v${version})은 그대로예요. 출처와 비교하려면 [최신 상품 갱신하기]를 눌러 주세요`
    : '아직 갱신한 결과가 없어요. 출처와 비교하려면 [최신 상품 갱신하기]를 눌러 주세요'
const LOAD_FAILED_TEXT = '갱신 결과를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요'
const LOAD_HINT = '갱신해 둔 결과를 바로 불러와요. 몇 초면 끝나요'
const NO_BASE_VERSION_TEXT =
  '사이트에 첫 상품 게시가 되기 전에 갱신한 결과라 반영할 수 없어요. [최신 상품 갱신하기]로 다시 갱신해 검토한 뒤 반영해 주세요'

// 출처 카드 설명
const SOURCE_DESC = {
  KINFA: { desc: '대출상품한눈에, 공공데이터포털', kind: '정책, 서민금융' },
  FSS: { desc: '금융상품한눈에, 금융상품통합비교공시', kind: '은행, 인터넷은행, 2금융권' },
}

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 40px;
`

// 현황 4칸: 테두리 상자, 작은 이름 + 큰 숫자 + 보조 글
const Tiles = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

const Tile = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 18px 20px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  small {
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  b {
    font-family: var(--f-num);
    font-size: var(--fs-h3);
    font-weight: 900;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }
  b small {
    margin-left: 2px;
    color: var(--ink-2);
    font-family: var(--f-ui);
    font-size: var(--fs-sm);
  }
  em {
    color: var(--muted);
    font-size: var(--fs-xs);
    font-style: normal;
    font-weight: 600;
  }
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 20px;
`

// 버튼 + 옆 안내 글 한 줄
const ActionRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
`

const Hint = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.55;
`

// 확인 창 안내 상자 안 아래 줄 오른쪽: [그래도 다시 갱신하기] (안내 상자가 p라 span으로 줄을 만듦)
const ReRunLine = styled.span`
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
`

// 현황 칸의 날짜: 숫자 칸(Tile b)보다 한 단계 작게 (&&로 Tile b보다 우선)
const TileTime = styled.b`
  && {
    font-size: var(--fs-xl);
  }
`

const Sources = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

// 출처 카드: 체크 + 이름 + 설명 + 작은 글. 고르면 테두리 진하게
const SourceCard = styled.label`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px;
  border: 1px solid ${({ $isOn }) => ($isOn ? 'var(--ink-2)' : 'var(--line-2)')};
  border-radius: var(--r-md);
  background: var(--paper);
  box-shadow: ${({ $isOn }) => ($isOn ? 'inset 0 0 0 1px var(--ink-2)' : 'none')};
  cursor: pointer;
  transition: border-color var(--t-fast), box-shadow var(--t-fast);
  input {
    flex: none;
    width: 19px;
    height: 19px;
    margin: 2px 0 0;
    accent-color: var(--ink);
  }
  b {
    display: block;
    font-size: var(--fs-base);
    font-weight: 800;
  }
  span span {
    display: block;
    margin-top: 2px;
    color: var(--ink-2);
    font-size: var(--fs-sm);
  }
  small {
    display: block;
    margin-top: 6px;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
  &:has(input:disabled) {
    opacity: 0.6;
    cursor: not-allowed;
  }
`

function getSourceCount(catalog, source) {
  return catalog?.sourceCounts?.find((item) => item.source === source)?.count
}

// 이 화면에서 시작하거나 [기다리지 않기]한 갱신 { jobId, startedAt (ms), isDetached }
// 컴포넌트 밖에 두어 다른 메뉴에 갔다 와도 (다시 그려져도) 경과 시간과 '기다리지 않기'를 이어서 씀. 새로고침하면 사라짐
// 읽고 쓰는 것은 아래 함수로만 (컴포넌트 안에서 밖의 변수를 직접 바꾸지 않게)
const waitMemory = { wait: null }
const rememberWait = (wait) => {
  waitMemory.wait = wait
}
const rememberedWaitOf = (job) => (waitMemory.wait?.jobId === job.jobId ? waitMemory.wait : null)

// 갱신 시작 시각: 기억한 시각, 없으면 서버 시작 시각 createdAt ('yyyy-MM-dd HH:mm', 분 단위), 그것도 없으면 지금
function startedAtOf(job) {
  const wait = rememberedWaitOf(job)
  if (wait) return wait.startedAt
  const time = parseDateTime(job.createdAt)
  return Number.isNaN(time) ? Date.now() : time
}

// 화면을 열 때 진행 중인 갱신: [기다리지 않기]한 작업이면 잠그지 않음
const isDetachedJob = (job) => Boolean(rememberedWaitOf(job)?.isDetached)

// 진행 중(RUNNING)인데 시작한 지 MAX_WAIT_MS가 지난 작업 (진행 확인을 다시 띄우지 않고 바로 안내)
const isOverdue = (job) => job?.jobStatus === 'RUNNING' && Date.now() - startedAtOf(job) > MAX_WAIT_MS

// '마지막 갱신'에 쓸 작업: 결과가 있는 작업만 (실패한 작업의 끝난 시각은 갱신한 시각이 아님)
const hasResult = (job) => ['DONE', 'PUBLISHED', 'EXPIRED'].includes(job?.jobStatus)

// onDone(작업, 스크롤 여부): 반영 전 결과를 ②에 넘김 (null이면 ②를 비움). AdminPage에서 useCallback으로 고정
function ImportPanel({ catalog, catalogStatus, onReloadCatalog, onDone }) {
  const [sources, setSources] = useState(IMPORT_SOURCE_OPTIONS.map((option) => option.value))
  // 갱신 작업: idle 대기 / running 진행 중 / done 끝 / failed 실패 (반영할 수 없는 결과, 시작 실패, 진행 확인 시간 초과 포함)
  //   detached 기다리지 않기 (서버 갱신은 계속, 잠금 없이 초만 셈) / ready 기다리지 않기 중에 끝남 ([최신 상품 불러오기] 안내)
  const [jobStatus, setJobStatus] = useState('idle')
  const [jobId, setJobId] = useState(null)
  // 갱신 시작 시각 (ms): 진행 문구의 경과 초는 이 시각부터 셈
  const [startedAt, setStartedAt] = useState(null)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState('')
  // 마지막 갱신 시각 (결과가 있는 최근 작업의 finishedAt, 현황에 표시)
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null)
  // [최신 상품 불러오기]: 읽는 중, 버튼 옆 안내, 오류 문구
  const [isLoading, setIsLoading] = useState(false)
  const [loadHint, setLoadHint] = useState(LOAD_HINT)
  const [loadError, setLoadError] = useState('')
  // [최신 상품 갱신하기]를 눌렀을 때 다시 쓸 수 있는 결과 (있으면 확인 창), 최근 작업을 읽는 중
  const [reusableJob, setReusableJob] = useState(null)
  const [isChecking, setIsChecking] = useState(false)
  // 확인 창이 열리면 [결과 불러오기]에 초점 (Modal이 첫 버튼에 준 초점을 뒤에서 옮김. Enter 한 번에 2분 갱신이 시작되지 않게)
  const loadReusableRef = useRef(null)
  // 갱신 시작 응답(작업 번호)이 오기 전에 [기다리지 않기]를 눌렀는지 (작업 번호가 오면 그대로 기억)
  const isDetachedBeforeIdRef = useRef(false)
  const isReusableOpen = reusableJob !== null
  useEffect(() => {
    if (isReusableOpen) loadReusableRef.current?.focus()
  }, [isReusableOpen])

  const isRunning = jobStatus === 'running'
  // 진행 확인을 하는 동안: 지켜보기(잠금) + 기다리지 않기(잠금 없이 초만 세고, 끝나면 불러오기 안내)
  const isDetached = jobStatus === 'detached'
  const isPolling = isRunning || isDetached

  // 열 때 최근 작업 (API-33 latest, DB만): 마지막 갱신 시각, 진행 중이면 이어서 확인 (15분이 지났으면 바로 시간 초과 안내),
  //   반영 전 결과가 있으면 ②에 바로 (스크롤 안 함)
  //   [기다리지 않기]한 작업이 그사이 끝났으면 ②에 바로 넣지 않고 '끝났어요, [최신 상품 불러오기]' 안내
  useEffect(() => {
    let isCancelled = false
    adminApi
      .getLatestImport()
      .then((job) => {
        if (isCancelled || !job) return
        if (hasResult(job) && job.finishedAt) setLastRefreshedAt(job.finishedAt)
        if (isOverdue(job)) {
          setJobStatus('failed')
          setError(WAIT_OVER_TEXT)
        } else if (job.jobStatus === 'RUNNING') {
          setJobId(job.jobId)
          setStartedAt(startedAtOf(job))
          setJobStatus(isDetachedJob(job) ? 'detached' : 'running')
        } else if (job.jobStatus === 'DONE' && isDetachedJob(job)) {
          setJobId(job.jobId)
          setJobStatus('ready')
        } else if (job.jobStatus === 'DONE') {
          if (hasBaseVersion(job)) onDone(job, false)
          else setError(NO_BASE_VERSION_TEXT)
        }
      })
      .catch(() => {
        // 작업 없음(404) 등은 평소 화면
      })
    return () => {
      isCancelled = true
    }
  }, [onDone])

  // 진행 확인 (API-33): 1초마다, 갱신 시작부터 MAX_WAIT_MS까지. 앞 요청이 안 끝났으면 그 번은 건너뜀
  //   기다리지 않기 중에 끝나면 ②에 넣지 않고 'ready' (버튼 옆에 [최신 상품 불러오기] 안내)
  //   시간이 지나면 멈추고 시간 초과 안내 (마지막 확인이 서버 꺼짐(503)이었으면 그 안내를 그대로 둠: 다시 갱신해도 안 되므로)
  //   서버는 시작한 지 30분 넘은 RUNNING을 읽을 때(진행 확인, 최근 작업) FAILED로 정리해 알려 줌 (아래 실패 글)
  useEffect(() => {
    if (!isPolling || jobId === null) return undefined
    // 제한 시간은 갱신 시작 시각부터 셈 ([기다리지 않기]로 진행 확인을 다시 시작해도 처음부터 세지 않게)
    const limitFrom = startedAt ?? Date.now()
    let isWaiting = false
    // 서버에 한 번은 물어본 뒤에만 시간 초과로 멈춤 (진행 확인을 다시 시작한 직후([기다리지 않기] 등)에 그사이 끝났을 수 있음)
    let hasChecked = false
    // 마지막 확인이 서버 꺼짐(503)이었는지
    let isDown = false
    // 멈춘 뒤(시간 초과, [기다리지 않기]로 다시 시작, 화면 떠남, 401) 늦게 온 응답은 무시 (안내 글을 지우거나 ②에 넣지 않게)
    let isStopped = false
    const stop = () => {
      isStopped = true
      clearInterval(timer)
    }
    const timer = setInterval(async () => {
      setSeconds(Math.max(0, Math.round((Date.now() - limitFrom) / 1000)))
      if (hasChecked && Date.now() - limitFrom > MAX_WAIT_MS) {
        stop()
        setJobStatus('failed')
        setError(isDown ? adminApi.SERVICE_DOWN_TEXT : WAIT_OVER_TEXT)
        // [최신 상품 불러오기]의 '진행 중이에요' 안내도 기본 글로 (진행 확인이 끝남)
        setLoadHint(LOAD_HINT)
        return
      }
      if (isWaiting) return
      isWaiting = true
      try {
        // 응답 없는 요청에 묶이지 않게 시간 제한 (넘으면 실패로 끝나고 다음 번에 다시 물음)
        const job = await adminApi.getImport(jobId, POLL_TIMEOUT_MS)
        if (isStopped) return
        // 다시 응답하면 503 안내를 지움 (끝난 응답이면 아래에서 상태별 글을 다시 넣음)
        isDown = false
        setError('')
        if (job?.jobStatus === 'RUNNING') return
        stop()
        setLoadHint(LOAD_HINT)
        if (hasResult(job) && job.finishedAt) setLastRefreshedAt(job.finishedAt)
        if (job?.jobStatus === 'DONE' && isDetached) {
          setJobStatus('ready')
        } else if (job?.jobStatus === 'DONE' && hasBaseVersion(job)) {
          setJobStatus('done')
          onDone(job, true)
        } else if (job?.jobStatus === 'DONE') {
          // 반영할 수 없는 결과: '끝났어요, ②에서 검토' 대신 실패 상태로 두고 다시 갱신 안내만
          setJobStatus('failed')
          setError(NO_BASE_VERSION_TEXT)
        } else if (job?.jobStatus === 'EXPIRED') {
          setJobStatus('failed')
          setError(adminApi.IMPORT_EXPIRED_TEXT)
        } else if (job?.jobStatus === 'PUBLISHED') {
          setJobStatus('idle')
          setError('이미 반영된 작업이에요. 필요하면 다시 갱신해 주세요')
        } else {
          setJobStatus('failed')
          setError(FAILED_TEXT)
        }
      } catch (err) {
        if (isStopped) return
        // 401은 axiosInstance가 로그인 화면으로 보냄. 그 밖의 실패는 다음 번에 다시 확인 (데이터 서버가 꺼졌으면 안내를 띄운 채)
        isDown = adminApi.isServiceDown(err)
        if (err.response?.status === 401) stop()
        else if (isDown) setError(adminApi.SERVICE_DOWN_TEXT)
      } finally {
        isWaiting = false
        hasChecked = true
      }
    }, POLL_MS)
    return stop
  }, [isPolling, isDetached, jobId, startedAt, onDone])

  // [최신 상품 불러오기]: 갱신해 둔 최근 작업을 읽어 ②에 보여 줌 (외부 API 안 부름). 상태별 안내는 버튼 옆, 아래
  const handleLoad = async () => {
    setLoadError('')
    setError('')
    setIsLoading(true)
    try {
      const job = await adminApi.getLatestImport()
      if (hasResult(job) && job.finishedAt) setLastRefreshedAt(job.finishedAt)
      if (job?.jobStatus === 'DONE' && !hasBaseVersion(job)) {
        onDone(null, false)
        setLoadHint(LOAD_HINT)
        setLoadError(NO_BASE_VERSION_TEXT)
      } else if (job?.jobStatus === 'DONE') {
        onDone(job, true)
        setLoadHint(`${formatDateTime(job.finishedAt)}에 갱신한 결과예요. 바뀐 상품 ${formatNumber(job.items?.length ?? 0)}건을 아래 ②에 보여 줘요`)
        // 기다리지 않기로 끝난 결과를 불러왔으면 '끝났어요' 안내를 '검토한 뒤 반영' 안내로
        if (rememberedWaitOf(job)) rememberWait(null)
        setJobStatus((prev) => (prev === 'ready' ? 'done' : prev))
      } else if (isOverdue(job)) {
        setJobStatus('failed')
        setLoadHint(LOAD_HINT)
        setLoadError(WAIT_OVER_TEXT)
      } else if (job?.jobStatus === 'RUNNING') {
        watchAgain(job)
        setLoadHint('갱신이 진행 중이에요. 끝나면 아래 ②에 바로 보여 줘요')
      } else if (job?.jobStatus === 'PUBLISHED') {
        onDone(job, true)
        setLoadHint(
          `마지막 결과는 이미 반영했어요 (${formatDateTime(job.finishedAt)} 갱신). 남은 항목은 아래 ②에서 볼 수 있어요. 새로 받아오려면 [최신 상품 갱신하기]를 눌러 주세요`,
        )
      } else if (job?.jobStatus === 'EXPIRED') {
        onDone(job, true)
        setLoadHint('갱신한 지 24시간이 지나 반영할 수 없어요. 아래 ②에서 결과를 보기만 할 수 있어요. 반영하려면 [최신 상품 갱신하기]로 다시 갱신해 주세요')
      } else {
        onDone(null, false)
        setLoadHint(LOAD_HINT)
        setLoadError(FAILED_TEXT)
      }
    } catch (err) {
      // 작업이 없을 때(404)만 ②를 비움. 다시 읽기만 실패했으면 보고 있던 ② 목록과 선택은 그대로
      setLoadHint(LOAD_HINT)
      if (err.response?.status === 404) {
        onDone(null, false)
        setLoadError(noJobText(catalog?.currentVersion))
      } else if (err.response?.status !== 401) setLoadError(adminApi.adminErrorText(err, LOAD_FAILED_TEXT))
    } finally {
      setIsLoading(false)
    }
  }

  const handleToggleSource = (value, checked) => {
    setSources((prev) => (checked ? [...prev, value] : prev.filter((item) => item !== value)))
  }

  // [최신 상품 갱신하기]: 다시 쓸 수 있는 결과가 있으면 확인 창, 없으면(작업 없음, 읽기 실패 포함) 바로 갱신
  //   서버에서 아직 갱신 중이면 (기다리지 않기 뒤 등) 새로 시작하지 않고 진행 확인을 이어서
  const handleRefresh = async () => {
    // [최신 상품 불러오기]가 남긴 안내, 오류 글은 기본으로 (같은 글이 두 버튼 아래에 겹치거나 지난 상태가 남지 않게)
    setLoadError('')
    setLoadHint(LOAD_HINT)
    setIsChecking(true)
    const job = await adminApi.getLatestImport().catch(() => null)
    setIsChecking(false)
    if (isOverdue(job)) {
      setJobStatus('failed')
      setError(WAIT_OVER_TEXT)
    } else if (job?.jobStatus === 'RUNNING') watchAgain(job)
    else if (isReusable(job, catalog?.currentVersion, sources)) setReusableJob(job)
    else startRefresh()
  }

  // [기다리지 않기]: 잠금만 풂 (진행 확인과 초는 계속). 서버 갱신은 끝까지 돌고, 끝난 결과는 [최신 상품 불러오기]로 봄
  //   다른 메뉴에 갔다 와도 그 작업은 잠그지 않게 기억 (시작 응답 전에 눌렀으면 작업 번호가 올 때 기억)
  const handleStopWaiting = () => {
    if (jobId !== null) rememberWait({ jobId, startedAt: startedAt ?? Date.now(), isDetached: true })
    else isDetachedBeforeIdRef.current = true
    // 불러오기의 '끝나면 ②에 바로 보여 줘요' 안내는 기다리지 않기와 맞지 않아 기본 글로
    setLoadHint(LOAD_HINT)
    setJobStatus('detached')
  }

  // 서버에서 갱신 중인 작업을 다시 지켜봄 ([불러오기], [갱신하기]를 직접 눌렀을 때. 기다리지 않기는 풂)
  //   시작 응답 전에 누른 [기다리지 않기]도 풂 (늦게 온 시작 응답이 기다리지 않기로 덮어 기억하지 않게)
  const watchAgain = (job) => {
    const jobStartedAt = startedAtOf(job)
    isDetachedBeforeIdRef.current = false
    rememberWait({ jobId: job.jobId, startedAt: jobStartedAt, isDetached: false })
    setError('')
    setJobId(job.jobId)
    setStartedAt(jobStartedAt)
    setJobStatus('running')
  }

  // 확인 창 [결과 불러오기]: [최신 상품 불러오기]와 같음 (그사이 바뀌었을 수 있어 다시 읽음)
  const handleLoadReusable = () => {
    setReusableJob(null)
    handleLoad()
  }

  // 갱신 시작: 이걸 눌렀을 때만 외부 API 전체 수집. 시작하면 옛 결과는 서버에서 지워지므로 ②도 비움
  const startRefresh = async () => {
    setReusableJob(null)
    setError('')
    setLoadError('')
    setLoadHint(LOAD_HINT)
    setSeconds(0)
    // 새 작업 번호가 오기 전에 옛 번호로 진행 확인을 하지 않게 비움 (시작 응답이 1초보다 늦을 때)
    setJobId(null)
    isDetachedBeforeIdRef.current = false
    const clickedAt = Date.now()
    setStartedAt(clickedAt)
    setJobStatus('running')
    try {
      const data = await adminApi.postImport(sources)
      if (data?.jobId === undefined || data?.jobId === null) {
        setJobStatus('failed')
        setError(FAILED_TEXT)
        return
      }
      rememberWait({ jobId: data.jobId, startedAt: clickedAt, isDetached: isDetachedBeforeIdRef.current })
      setJobId(data.jobId)
      onDone(null, false)
    } catch (err) {
      setJobStatus('failed')
      if (err.response?.status === 409) setError(err.response.data?.message ?? '이미 갱신하는 중이에요. 끝난 뒤 확인해 주세요')
      else if (err.response?.status !== 401) setError(adminApi.adminErrorText(err, FAILED_TEXT))
    }
  }

  let tiles
  if (catalogStatus === 'loading') {
    tiles = <LoadingText />
  } else if (catalogStatus === 'error') {
    tiles = <RetryStatus text="현황을 불러오지 못했어요" onRetry={onReloadCatalog} />
  } else {
    tiles = (
      <Tiles>
        {IMPORT_SOURCE_OPTIONS.map((option) => (
          <Tile key={option.value}>
            <small>{option.label} 상품</small>
            <b>
              {formatNumber(getSourceCount(catalog, option.value))}
              <small>개</small>
            </b>
            <em>{SOURCE_DESC[option.value].kind}, 게시 중</em>
          </Tile>
        ))}
        {/* 마지막 반영 시각을 크게, 버전 번호(반영 이력에서 찾을 때 씀)와 마지막 갱신은 작게 */}
        <Tile>
          <small>마지막 반영</small>
          <TileTime>{catalog?.lastUpdatedAt ? formatDateTime(catalog.lastUpdatedAt) : '반영 기록 없음'}</TileTime>
          <em>
            {catalog?.currentVersion != null && `버전 v${catalog.currentVersion}`}
            {catalog?.currentVersion != null && lastRefreshedAt && ', '}
            {lastRefreshedAt && `마지막 갱신 ${formatDateTime(lastRefreshedAt)}`}
          </em>
        </Tile>
        <Tile>
          <small>자동 판매 종료 확인 전</small>
          <b>
            {formatNumber(catalog?.autoClosedUncheckedCount)}
            <small>개</small>
          </b>
          <em>매일 06:00 공시 종료일이 지난 상품을 판매 종료해요</em>
        </Tile>
      </Tiles>
    )
  }

  // 진행 문구 (화면 낭독기가 읽는 글) + 경과 초 (매초 바뀌어 낭독기가 매번 읽지 않게 따로 aria-hidden)
  let progressText
  let secondsText = ''
  if (isRunning) {
    progressText = '출처에서 상품을 받아 지금 사이트와 맞춰 보는 중이에요…'
    secondsText = ` (${seconds}초, 2분 안팎 걸려요)`
  } else if (jobStatus === 'done') progressText = '갱신이 끝났어요. 아래 ②에서 검토한 뒤 반영해 주세요'
  else if (isDetached) {
    progressText = '갱신은 서버에서 계속돼요… 끝나면 여기에 알려 드릴게요'
    secondsText = ` (${seconds}초)`
  } else if (jobStatus === 'ready') progressText = '갱신이 끝났어요. [최신 상품 불러오기]를 누르면 결과를 아래 ②에 보여 줘요'
  else if (sources.length === 0) progressText = '출처를 하나 이상 골라 주세요'
  else progressText = '출처에서 상품을 새로 받아와요. 2분 안팎 걸려요'

  return (
    <Wrap>
      {tiles}
      <Section aria-labelledby="import-panel-title">
        <StepHead no={1} titleId="import-panel-title" title="최신 상품 불러오기, 갱신">
          [최신 상품 불러오기]는 갱신해 둔 결과를 몇 초 만에 아래 ②에 보여 줘요. 새로 받아오려면 [최신 상품 갱신하기]를 눌러요 (2분 안팎).
          <br />
          이 단계에서는 사이트가 바뀌지 않아요. 갱신한 결과는 24시간 동안 반영할 수 있어요.
        </StepHead>
        <ActionRow>
          {/* 불러오기와 갱신은 서로 잠금: 늦게 온 불러오기 응답이 갱신을 시작해 비운 ②에 옛 결과를 넣지 않게 */}
          <Button onClick={handleLoad} disabled={isLoading || isRunning || isChecking}>
            <Icon name="search" />
            최신 상품 불러오기
          </Button>
          <Hint role="status">{isLoading ? '갱신 결과를 읽는 중이에요…' : loadHint}</Hint>
        </ActionRow>
        <InlineError>{loadError}</InlineError>
        <Sources>
          {IMPORT_SOURCE_OPTIONS.map((option) => {
            const isOn = sources.includes(option.value)
            return (
              <SourceCard key={option.value} $isOn={isOn}>
                <input
                  type="checkbox"
                  checked={isOn}
                  disabled={isRunning}
                  onChange={(event) => handleToggleSource(option.value, event.target.checked)}
                />
                <span>
                  <b>{option.label}</b>
                  <span>{SOURCE_DESC[option.value].desc}</span>
                  <small>
                    {SOURCE_DESC[option.value].kind}, 게시 중 {formatNumber(getSourceCount(catalog, option.value))}개
                  </small>
                </span>
              </SourceCard>
            )
          })}
        </Sources>
        <ActionRow>
          <Button
            $variant="outline"
            onClick={handleRefresh}
            disabled={sources.length === 0 || isRunning || isChecking || isLoading}
          >
            <Icon name="refresh" />
            최신 상품 갱신하기
          </Button>
          <Hint>
            <span role="status">{progressText}</span>
            {secondsText && <span aria-hidden="true">{secondsText}</span>}
          </Hint>
          {isRunning && (
            <Button $variant="soft" $size="sm" onClick={handleStopWaiting}>
              기다리지 않기
            </Button>
          )}
        </ActionRow>
        <InlineError>{error}</InlineError>
      </Section>

      {/* 확인 창: ConfirmDialog는 본문 안 [그래도 다시 갱신하기]가 첫 버튼이라 열릴 때 초점을 받음 → Modal로 그리고 초점은 [결과 불러오기]에 */}
      <Modal isOpen={reusableJob !== null} onClose={() => setReusableJob(null)} label="갱신해 둔 결과" width={460} showClose={false}>
        <DialogTitle>갱신해 둔 결과가 있어요</DialogTitle>
        {reusableJob !== null && (
          <DialogNote $isAlone>
            {reusableJob.jobStatus === 'PUBLISHED' ? (
              <>
                {formatDateTime(reusableJob.finishedAt)}에 갱신해 반영까지 마친 결과가 있어요. 그 뒤로 출처가 바뀌지 않았다면 다시 갱신해도
                새로 받을 상품이 없어요. 다시 갱신하면 2분 안팎 걸려요.
              </>
            ) : (
              <>
                {formatDateTime(reusableJob.finishedAt)}에 갱신한 결과로,{' '}
                <b>{formatDeadline(reusableJob.finishedAt, IMPORT_KEEP_HOURS)}</b>까지 반영할 수 있어요. 그 뒤로 사이트 상품은 바뀌지
                않았어요. 다시 갱신하면 2분 안팎 걸려요.
              </>
            )}
            <ReRunLine>
              <Button $variant="soft" $size="sm" onClick={startRefresh}>
                그래도 다시 갱신하기
              </Button>
            </ReRunLine>
          </DialogNote>
        )}
        <DialogActions>
          <Button $variant="outline" onClick={() => setReusableJob(null)}>
            취소
          </Button>
          <Button ref={loadReusableRef} onClick={handleLoadReusable}>
            결과 불러오기
          </Button>
        </DialogActions>
      </Modal>
    </Wrap>
  )
}

export default ImportPanel
