import { useEffect, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { AUTO_CLOSED_STATUS_LABEL } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { Button, InlineError, Tag, busyStyle } from '../../styles/common'
import { formatDate, formatDateTime } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import ConfirmDialog from '../common/ConfirmDialog'
import ChipGroup from '../ui/ChipGroup'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Pager from '../ui/Pager'

// AD-11 자동 판매 종료 확인: 칩 (확인 전 (기본) / 확인함 / 다시 게시함) / 선택 바 (전체 선택, n개 선택, [확인 · 판매 종료 유지] [다시 게시]) / 줄 (체크, 상품명·기관, 종료일, 판매 종료한 날, 상태)
// 체크는 '확인 전'(checkResult null) 줄에만 (이미 처리한 줄은 서버가 409)
// [확인] → 고른 상품 여러 개 한 번에 → API-48 PATCH { productIds, action: KEEP }
// [다시 게시] → 확인 창 (종료일을 비우고 다시 게시, 출처 종료일이 그대로여도 다음 갱신 때 판매 종료로 다시 뜨지 않음: FastAPI imports.py compare) → API-48 PATCH { action: REOPEN }
// 끝나면 목록 다시 불러옴 + onChanged() (메뉴 개수) / 0건 선택 → 버튼 잠금 / 409 → 서버 문구 ('다른 관리자가 먼저 처리했어요') + 다시 불러오기 / 연타 방지 (E5)
// 20건씩 쪽 넘김 (Pager, E7, PageInfo) / 칩이나 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert, 바꾸는 함수에서 바꿈)
//   표가 사라졌다 다시 그려지며 높이가 출렁이는 깜빡임이 없음. 이전 목록이 없을 때(처음)만 '불러오는 중' 글 (0.3초가 넘을 때만, LoadingText)
// 0건 → 빈 상태 (관리자 목록 안은 테두리 없는 작은 글씨) / 판매 종료는 매일 06:00 서버가 자동으로
// AutoClosedResponseDTO: productId, productName, companyName, discloseEnd (다시 게시하면 null), closedAt, checkResult (null 확인 전, KEEP, REOPEN)
const MAX_SELECT = 100
const PAGE_SIZE = 20

const CHIP_OPTIONS = Object.entries(AUTO_CLOSED_STATUS_LABEL).map(([value, label]) => ({ value, label }))

const STATUS_VARIANT = { UNCHECKED: 'bad', KEEP: 'default', REOPEN: 'good' }

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const SecHead = styled.div`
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

// 선택 바: 전체 선택 + n개 선택 + 버튼
const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 10px 12px 10px 6px;
  border-radius: var(--r-sm) var(--r-sm) 0 0;
  background: var(--mist);
`

const AllCheck = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--fs-sm);
  font-weight: 700;
  cursor: pointer;
  input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: var(--brand-strong);
  }
`

const BarCount = styled.span`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  b {
    color: var(--ink);
  }
`

const BarActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-left: auto;
  @media (max-width: 899px) {
    margin-left: 0;
  }
`

// 줄: 체크 | 상품 | 종료일 | 판매 종료한 날 | 상태
const List = styled.div`
  border-top: 2px solid var(--ink);
`

const Row = styled.div`
  display: grid;
  grid-template-columns: 24px minmax(0, 1.6fr) 96px 120px minmax(0, 1fr);
  gap: 16px;
  align-items: center;
  padding: 16px 6px;
  border-bottom: 1px solid var(--line);
  input {
    width: 18px;
    height: 18px;
    margin: 0;
    accent-color: var(--brand-strong);
  }
  @media (max-width: 899px) {
    grid-template-columns: 24px minmax(0, 1fr) auto;
    gap: 6px 12px;
    padding: 14px 4px;
    > span:first-child {
      grid-row: 1 / 4;
    }
  }
`

const HeadRow = styled(Row)`
  padding: 10px 6px;
  color: var(--cocoa);
  font-size: var(--fs-xs);
  font-weight: 700;
  @media (max-width: 899px) {
    display: none;
  }
`

const Name = styled.span`
  min-width: 0;
  b {
    display: block;
    font-size: var(--fs-base);
    font-weight: 800;
    line-height: 1.4;
  }
  small {
    display: block;
    margin-top: 2px;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
`

const Cell = styled.span`
  color: var(--ink-2);
  font-family: var(--f-num);
  font-size: var(--fs-sm);
  font-variant-numeric: tabular-nums;
  small {
    display: none;
    color: var(--cocoa);
    font-family: var(--f-ui);
  }
  @media (max-width: 899px) {
    grid-column: 2 / -1;
    small {
      display: inline;
    }
  }
`

const State = styled.span`
  @media (max-width: 899px) {
    grid-column: 3;
    grid-row: 1;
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

const Mine = styled.p`
  margin-bottom: 20px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.6;
`

const statusOf = (item) => item.checkResult ?? 'UNCHECKED'

// 목록 자리: 새 목록을 받는 동안 이전 결과를 그대로 두고 누를 수 없게 (inert), 0.3초가 넘으면 흐리게 (busyStyle)
const Busy = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  ${busyStyle}
`

function AutoClosedList({ onChanged }) {
  const showToast = useUiStore((state) => state.showToast)
  const [filter, setFilter] = useState('UNCHECKED')
  const [page, setPage] = useState(1)
  // 목록: status loading / error / done, total = 이 칩의 전체 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [attempt, setAttempt] = useState(0)
  const [selectedIds, setSelectedIds] = useState([])
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getAutoClosed({ filter, page })
      .then((data) => {
        if (isCancelled) return
        const total = data?.total ?? 0
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        // 처리해서 지금 쪽이 비었으면 마지막 쪽으로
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
  }, [filter, page, attempt])

  const reload = () => {
    setResult(toLoading)
    setSelectedIds([])
    setAttempt((count) => count + 1)
  }

  // 칩을 바꾸면 그 상태만 보이고 선택은 비움. 바꾸는 순간 '불러오는 중'
  // 같은 칩, 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handleFilter = (value) => {
    if (value === filter) return
    setResult(toLoading)
    setSelectedIds([])
    setError('')
    setFilter(value)
    setPage(1)
  }

  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setSelectedIds([])
    setPage(value)
  }

  // 체크할 수 있는 줄: 확인 전
  const selectableIds = result.items.filter((item) => statusOf(item) === 'UNCHECKED').map((item) => item.productId)
  const isAllSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id))

  const handleToggle = (productId, checked) => {
    setSelectedIds((prev) => (checked ? [...prev, productId] : prev.filter((id) => id !== productId)))
  }

  const handleToggleAll = (checked) => {
    setSelectedIds(checked ? selectableIds.slice(0, MAX_SELECT) : [])
  }

  // action: KEEP 확인 / REOPEN 다시 게시
  const handleAction = async (action) => {
    setError('')
    setIsPending(true)
    try {
      await adminApi.patchAutoClosed({ productIds: selectedIds, action })
      setIsConfirmOpen(false)
      showToast(action === 'KEEP' ? `${selectedIds.length}개를 확인했어요` : `${selectedIds.length}개를 다시 게시했어요. 반영 이력에 남아요`)
      reload()
      onChanged()
    } catch (err) {
      const code = err.response?.status
      setIsConfirmOpen(false)
      if (code === 409) {
        showToast(err.response.data?.message ?? '다른 관리자가 먼저 처리했어요. 목록을 다시 불러왔어요')
        reload()
        onChanged()
      } else if (code !== 401) {
        setError(err.response?.data?.message ?? '처리하지 못했어요. 다시 시도해 주세요')
      }
    } finally {
      setIsPending(false)
    }
  }

  const hasSelection = selectedIds.length > 0

  // 이전 결과(빈 목록 포함)를 보여 주고 있었으면 받는 동안 그대로 흐리게 (처음 열 때만 불러오는 중 글)
  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = (
      <Status>
        자동 판매 종료 목록을 불러오지 못했어요
        <Button $size="sm" $variant="outline" onClick={reload}>
          다시 시도
        </Button>
      </Status>
    )
  } else if (result.items.length === 0) {
    body = <Status>이 상태의 상품이 없어요</Status>
  } else {
    body = (
      <>
        {selectableIds.length > 0 && (
          <Bar>
            <AllCheck>
              <input type="checkbox" checked={isAllSelected} onChange={(event) => handleToggleAll(event.target.checked)} />
              전체 선택
            </AllCheck>
            <BarCount>
              {hasSelection ? (
                <>
                  <b>{selectedIds.length}개</b> 선택
                </>
              ) : (
                '확인한 상품을 체크하세요'
              )}
            </BarCount>
            <BarActions>
              <Button $size="sm" $variant="outline" onClick={() => handleAction('KEEP')} disabled={!hasSelection || isPending}>
                <Icon name="check" size={16} />
                확인 · 판매 종료 유지
              </Button>
              <Button $size="sm" onClick={() => setIsConfirmOpen(true)} disabled={!hasSelection || isPending}>
                다시 게시
              </Button>
            </BarActions>
          </Bar>
        )}
        <List role="table" aria-label="자동으로 판매 종료된 상품">
          <HeadRow role="row">
            <span />
            <span role="columnheader">상품</span>
            <span role="columnheader">종료일</span>
            <span role="columnheader">판매 종료한 날</span>
            <span role="columnheader">상태</span>
          </HeadRow>
          {result.items.map((item) => {
            const status = statusOf(item)
            const isSelectable = status === 'UNCHECKED'
            return (
              <Row key={item.productId} role="row">
                <span role="cell">
                  {isSelectable && (
                    <input
                      type="checkbox"
                      aria-label={`${item.productName} 선택`}
                      checked={selectedIds.includes(item.productId)}
                      disabled={isPending}
                      onChange={(event) => handleToggle(item.productId, event.target.checked)}
                    />
                  )}
                </span>
                <Name role="cell">
                  <b>{item.productName}</b>
                  <small>{item.companyName}</small>
                </Name>
                <Cell role="cell">
                  <small>종료일 </small>
                  {formatDate(item.discloseEnd)}
                </Cell>
                <Cell role="cell">
                  <small>판매 종료한 날 </small>
                  {formatDateTime(item.closedAt)}
                </Cell>
                <State role="cell">
                  <Tag $variant={STATUS_VARIANT[status]}>{AUTO_CLOSED_STATUS_LABEL[status] ?? status}</Tag>
                </State>
              </Row>
            )
          })}
        </List>
      </>
    )
  }

  return (
    <Wrap aria-labelledby="auto-closed-title">
      <SecHead>
        <h2 id="auto-closed-title">자동 판매 종료 확인</h2>
        <p>매일 06:00에 공시 종료일이 지난 상품을 판매 종료로 바꿔요. 확인하고 그대로 두거나, 판매가 계속되면 다시 게시하세요.</p>
      </SecHead>
      <ChipGroup options={CHIP_OPTIONS} value={filter} onChange={handleFilter} size="sm" label="확인 상태" />
      <Busy $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </Busy>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="자동 판매 종료 목록 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />
      <InlineError>{error}</InlineError>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        label="다시 게시"
        title={`${selectedIds.length}개를 다시 게시할까요?`}
        titleSize="lg"
        confirmLabel="다시 게시"
        onConfirm={() => handleAction('REOPEN')}
        isConfirmDisabled={isPending}
        width={460}
      >
        <Mine>
          종료일을 비우고 다시 게시해요. 출처의 종료일이 그대로여도 다음 갱신 때 판매 종료로 다시 뜨지 않아요.
          <br />
          출처에서 상품이 아예 빠지면 그때는 판매 종료 항목으로 떠요. 판매가 계속되는 걸 확인한 경우에만 눌러 주세요.
        </Mine>
      </ConfirmDialog>
    </Wrap>
  )
}

export default AutoClosedList
