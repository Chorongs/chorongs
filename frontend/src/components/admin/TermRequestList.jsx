import { useEffect, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import useUiStore from '../../store/useUiStore'
import { Button, EmptyBox, InlineError, Tag, busyStyle } from '../../styles/common'
import { formatDateTime } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import { REMOVE_FAIL_TEXT } from '../../utils/removeText'
import ConfirmDialog from '../common/ConfirmDialog'
import SectionHeader from '../common/SectionHeader'
import LoadingText from '../ui/LoadingText'
import Pager from '../ui/Pager'
import { AdminItem, AdminList } from './AdminList'

// AD-14 용어 추가 요청: 이용자가 용어 사전에 없는 단어를 요청한 기록 (HELP-07) / 요청 많은 순 20건씩 (API-66 GET, PageInfo, Pager E7)
// 줄 (MY 줄 모양): 위 단어 + '사전에 있음' 딱지 (그사이 사전에 넣은 단어, inDictionary) / 아래 처음 요청 · 마지막 요청 / 오른쪽 요청 횟수
// 지우기는 MY 구역과 같은 고르기: 제목 줄 [선택 삭제] → 줄마다 체크칸 (줄을 눌러도 체크) → [N개 삭제] → 확인 창 → API-66 DELETE → 알림 + 목록 다시 / [취소] → 고르기 끝
// 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert) / 처음 열 때만 '불러오는 중' 글 (0.3초가 넘을 때만, LoadingText)
// 사전에 단어를 넣는 일은 이 화면 밖 (도움말 적재)
const PAGE_SIZE = 20

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const HeadActions = styled.div`
  display: flex;
  gap: 4px;
  ${busyStyle}
`

// 위 글: 단어 + 딱지
const WordLine = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`

const Count = styled.span`
  flex: none;
  color: var(--ink);
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`

const Mine = styled.p`
  margin-bottom: 20px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.6;
`

// 목록 자리: 새 목록을 받는 동안 이전 결과를 그대로 두고 누를 수 없게 (inert), 0.3초가 넘으면 흐리게 (busyStyle)
const Body = styled.div`
  ${busyStyle}
`

function TermRequestList() {
  const showToast = useUiStore((state) => state.showToast)
  const [page, setPage] = useState(1)
  // 목록: status loading / error / done, total = 전체 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [attempt, setAttempt] = useState(0)
  const [isSelecting, setIsSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getTermRequests({ page })
      .then((data) => {
        if (isCancelled) return
        const total = data?.total ?? 0
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        // 삭제해서 지금 쪽이 비었으면 마지막 쪽으로
        if (page > lastPage) {
          setResult(toLoading)
          setPage(lastPage)
          return
        }
        setResult({ status: 'done', items: data?.list ?? [], total })
      })
      .catch((err) => {
        // 401은 공통 처리(E4)가 관리자 상태를 guest로 바꿔 RequireAdmin이 /admin/login으로 보내므로 여기서 오류 화면을 그리지 않음
        if (!isCancelled && err.response?.status !== 401) setResult({ status: 'error', items: [], total: 0 })
      })
    return () => {
      isCancelled = true
    }
  }, [page, attempt])

  const stopSelecting = () => {
    setIsSelecting(false)
    setSelectedIds([])
  }

  const reload = () => {
    setResult(toLoading)
    stopSelecting()
    setAttempt((count) => count + 1)
  }

  // 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤). 쪽을 바꾸면 고른 것은 비움
  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setSelectedIds([])
    setPage(value)
  }

  const toggleSelect = (requestId) => {
    setSelectedIds((prev) => (prev.includes(requestId) ? prev.filter((id) => id !== requestId) : [...prev, requestId]))
  }

  const handleDelete = async () => {
    setError('')
    setIsPending(true)
    try {
      await adminApi.deleteTermRequests(selectedIds)
      setIsConfirmOpen(false)
      showToast(`용어 추가 요청에서 ${selectedIds.length}개를 삭제했어요`)
      reload()
    } catch (err) {
      setIsConfirmOpen(false)
      if (err.response?.status !== 401) setError(err.response?.data?.message ?? REMOVE_FAIL_TEXT)
    } finally {
      setIsPending(false)
    }
  }

  // 이전 결과(빈 목록 포함)를 보여 주고 있었으면 받는 동안 그대로 흐리게 (처음 열 때만 불러오는 중 글)
  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = (
      <EmptyBox>
        용어 추가 요청을 불러오지 못했어요
        <Button $size="sm" $variant="outline" onClick={reload}>
          다시 시도
        </Button>
      </EmptyBox>
    )
  } else if (result.items.length === 0) {
    body = <EmptyBox>용어 추가 요청이 없어요</EmptyBox>
  } else {
    body = (
      <AdminList label="용어 추가 요청">
        {result.items.map((item) => (
          <AdminItem
            key={item.requestId}
            isSelectable={isSelecting}
            isSelected={selectedIds.includes(item.requestId)}
            onSelect={() => toggleSelect(item.requestId)}
            selectLabel={`${item.termWord} 선택`}
            isDisabled={isPending}
            onClick={isSelecting ? () => toggleSelect(item.requestId) : undefined}
            main={
              <WordLine>
                {item.termWord}
                {item.inDictionary && <Tag $variant="good">사전에 있음</Tag>}
              </WordLine>
            }
            sub={`처음 요청 ${formatDateTime(item.createdAt)} · 마지막 요청 ${formatDateTime(item.lastRequestedAt)}`}
            action={<Count>{item.requestCount}회</Count>}
          />
        ))}
      </AdminList>
    )
  }

  const hasItems = (result.status === 'done' || isBusy) && result.items.length > 0

  return (
    <Wrap>
      <SectionHeader
        title="용어 추가 요청"
        description="이용자가 용어 사전에서 찾지 못해 추가를 요청한 단어예요. 많이 요청한 순으로 보여요. 사전에 넣었거나 넣지 않을 단어는 골라 삭제해 주세요."
        size="md"
      >
        {hasItems && (
          <HeadActions $isBusy={isBusy} inert={isBusy}>
            {isSelecting ? (
              <>
                <Button $size="sm" $variant="ghost" onClick={stopSelecting}>
                  취소
                </Button>
                <Button $size="sm" onClick={() => setIsConfirmOpen(true)} disabled={selectedIds.length === 0 || isPending}>
                  {selectedIds.length}개 삭제
                </Button>
              </>
            ) : (
              <Button $size="sm" $variant="ghost" onClick={() => setIsSelecting(true)}>
                선택 삭제
              </Button>
            )}
          </HeadActions>
        )}
      </SectionHeader>
      <Body $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </Body>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="용어 추가 요청 목록 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />
      <InlineError>{error}</InlineError>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        label="용어 추가 요청 선택 삭제"
        title={`선택한 단어 ${selectedIds.length}개를 삭제할까요?`}
        titleSize="lg"
        confirmLabel="삭제"
        onConfirm={handleDelete}
        isConfirmDisabled={isPending}
        width={460}
      >
        <Mine>목록에서만 삭제해요. 같은 단어를 이용자가 다시 요청하면 1회부터 새로 쌓여요.</Mine>
      </ConfirmDialog>
    </Wrap>
  )
}

export default TermRequestList
