import { useEffect, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { ADMIN_ACTIVITY_RESULT_LABEL, ADMIN_ACTIVITY_TYPE_LABEL } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { Button, Tag, busyStyle } from '../../styles/common'
import { formatDateTime } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import ChipGroup from '../ui/ChipGroup'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Pager from '../ui/Pager'

// 관리자 활동 기록 (승인권자만, /admin/activities): 종류 칩 (전체 + 7종) / 최신순 20건씩 (Pager) / [CSV 내려받기] (지금 칩 기준)
// 줄: 언제, 누가 ('탈퇴한 관리자' 포함), 종류 딱지 + 무엇, 메모 / API-64 (기록 4곳을 모은 것: 반영 이력, 신고 처리, 자동 판매 종료 확인, 가입 승인)
// 로그인, 거절, 역할 바꾸기, 잠금 풀기는 따로 남는 기록이 없어 보이지 않음
// 칩이나 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert, 바꾸는 함수에서 바꿈). 처음 열 때만 '불러오는 중' 글
// 401은 공통 처리(E4), 403(승인권자 아님)은 AdminPage가 메뉴에서 막음
const PAGE_SIZE = 20
const REMOVED_ADMIN = '탈퇴한 관리자'

const CHIP_OPTIONS = [{ value: 'ALL', label: '전체' }, ...Object.entries(ADMIN_ACTIVITY_TYPE_LABEL).map(([value, label]) => ({ value, label }))]

const TYPE_VARIANT = { PUBLISH: 'acc', ROLLBACK: 'default', HIDE: 'bad', SHOW: 'good', REPORT: 'warn', AUTO_CLOSE_CHECK: 'default', APPROVE: 'acc' }

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const SecHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  h2 {
    font-size: var(--fs-h4);
    font-weight: 800;
  }
  p {
    margin-top: 4px;
    color: var(--cocoa);
    font-size: var(--fs-md);
  }
`

const List = styled.ol`
  border-top: 2px solid var(--ink);
  list-style: none;
`

// 줄: 언제 | 누가 | 무엇 (종류 딱지 + 글 + 메모)
const Item = styled.li`
  display: grid;
  grid-template-columns: 136px 120px minmax(0, 1fr);
  gap: 16px;
  align-items: baseline;
  padding: 14px 6px;
  border-bottom: 1px solid var(--line);
  font-size: var(--fs-sm);
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
  }
`

const Time = styled.span`
  color: var(--ink-2);
  font-family: var(--f-num);
  font-variant-numeric: tabular-nums;
`

const By = styled.span`
  color: var(--ink);
  font-weight: 700;
  overflow-wrap: anywhere;
`

const What = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  min-width: 0;
  color: var(--ink);
  overflow-wrap: anywhere;
  small {
    flex-basis: 100%;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
  @media (max-width: 899px) {
    grid-column: 1 / -1;
  }
`

// 관리자 목록 안 빈 상태, 안내: 테두리 없는 작은 글씨
const Status = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 36px 20px;
  border-bottom: 1px solid var(--line);
  color: var(--cocoa);
  font-size: var(--fs-md);
  text-align: center;
`

// 목록 자리: 새 목록을 받는 동안 이전 결과를 그대로 두고 누를 수 없게 (inert), 0.3초가 넘으면 흐리게 (busyStyle)
const Busy = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  ${busyStyle}
`

const resultText = (item) => ADMIN_ACTIVITY_RESULT_LABEL[item.resultCode] ?? item.resultCode

// 무엇 글: 종류마다 대상과 결과
function whatText(item) {
  switch (item.activityType) {
    case 'REPORT':
      return `${item.productName ?? '(상품명 없음)'} · 신고 ${item.itemCount ?? 0}건 · ${resultText(item)}`
    case 'AUTO_CLOSE_CHECK':
      return `상품 ${item.itemCount ?? 0}개 · ${resultText(item)}`
    case 'APPROVE':
      return `${item.targetAdminName ?? REMOVED_ADMIN} 님을 ${resultText(item)}(으)로 승인`
    default:
      return `v${item.historyId ?? '-'} · 상품 ${item.itemCount ?? 0}개`
  }
}

function AdminActivityLog() {
  const showToast = useUiStore((state) => state.showToast)
  const [filter, setFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  // 목록: status loading / error / done, total = 이 칩의 전체 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [isDownloading, setIsDownloading] = useState(false)
  const type = filter === 'ALL' ? undefined : filter

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getAdminActivities({ type, page })
      .then((data) => {
        if (!isCancelled) setResult({ status: 'done', items: data?.list ?? [], total: data?.total ?? 0 })
      })
      .catch((err) => {
        if (!isCancelled && err.response?.status !== 401) setResult({ status: 'error', items: [], total: 0 })
      })
    return () => {
      isCancelled = true
    }
  }, [type, page, attempt])

  const reload = () => {
    setResult(toLoading)
    setAttempt((count) => count + 1)
  }

  // 같은 칩, 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handleFilter = (value) => {
    if (value === filter) return
    setResult(toLoading)
    setFilter(value)
    setPage(1)
  }

  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setPage(value)
  }

  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await adminApi.downloadActivitiesCsv(type)
    } catch (err) {
      if (err.response?.status !== 401) showToast('내려받지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsDownloading(false)
    }
  }

  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = (
      <Status>
        활동 기록을 불러오지 못했어요
        <Button $size="sm" $variant="outline" onClick={reload}>
          다시 시도
        </Button>
      </Status>
    )
  } else if (result.items.length === 0) {
    body = <Status>활동 기록이 없어요</Status>
  } else {
    body = (
      <List aria-label="관리자 활동 기록">
        {result.items.map((item, index) => (
          <Item key={`${item.activityType}-${item.actedAt}-${item.historyId ?? item.productId ?? item.targetAdminId ?? index}`}>
            <Time>{formatDateTime(item.actedAt)}</Time>
            <By>{item.adminName ?? REMOVED_ADMIN}</By>
            <What>
              <Tag $variant={TYPE_VARIANT[item.activityType]}>{ADMIN_ACTIVITY_TYPE_LABEL[item.activityType] ?? item.activityType}</Tag>
              {whatText(item)}
              {item.memo && <small>메모: {item.memo}</small>}
            </What>
          </Item>
        ))}
      </List>
    )
  }

  return (
    <Wrap aria-labelledby="admin-activity-title">
      <SecHead>
        <div>
          <h2 id="admin-activity-title">활동 기록</h2>
          <p>관리자가 반영, 되돌리기, 숨기기, 신고 처리, 자동 판매 종료 확인, 가입 승인을 한 기록을 최신순으로 보여 줘요. 승인권자만 볼 수 있어요.</p>
        </div>
        <Button $size="sm" $variant="outline" onClick={handleDownload} disabled={isDownloading}>
          <Icon name="doc" size={14} />
          CSV 내려받기
        </Button>
      </SecHead>
      <ChipGroup options={CHIP_OPTIONS} value={filter} onChange={handleFilter} size="sm" label="활동 종류" />
      <Busy $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </Busy>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="활동 기록 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />
    </Wrap>
  )
}

export default AdminActivityLog
