import { useEffect, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import useUiStore from '../../store/useUiStore'
import { BusyList, Button, DialogNote, EmptyBox, InlineError, RowEnd, ScreenReaderText, SectionActions } from '../../styles/common'
import { toLoading } from '../../utils/loadingState'
import { REMOVE_FAIL_TEXT, withObjectParticle } from '../../utils/removeText'
import ConfirmDialog from '../common/ConfirmDialog'
import SectionHeader from '../common/SectionHeader'
import { RecordRow, RowRemoveButton } from '../my/MySection'
import Checkbox from '../ui/Checkbox'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Pager from '../ui/Pager'

// 관리자 목록 공통 부품: MY 구역(MY-03)과 같은 줄 모양을 관리자 목록 화면이 같이 씀
// AdminList: 목록 틀 (위 선 1px, MY 목록과 같음)
// AdminItem: 한 줄 = MY RecordRow (위 굵은 글 main / 아래 작은 글 sub / 오른쪽 action, onClick이 있으면 줄 전체가 버튼, 마우스를 올리면 위 글 주황)
//   tags: 딱지는 MY 목록(최근 본 대출, 찜, 저장한 추천 결과)처럼 줄 위에 따로 한 줄 (위 글 옆에 두면 좁은 화면에서 말줄임에 잘림)
//   isSelectable이면 앞에 체크칸 (공통 Checkbox UI-12, 칸 이름은 화면 낭독기용 selectLabel)
//   onRemove가 있으면 줄 안 오른쪽 끝(action 뒤, 세로 가운데)에 X (MY 구역과 같은 RowRemoveButton, 고르는 중에는 숨김, 버튼 이름은 removeLabel)
// SelectBar: 늘 보이는 선택 바 (전체 선택 체크 + 안내 글 + 오른쪽 버튼): 확인이 주 작업인 목록(자동 판매 종료, 갱신 비교)에서
//   지우기만 있는 목록은 MY처럼 제목 줄 [선택 삭제] → 체크칸 (SelectBar 안 씀)
// StepHead: 상품 업데이트 화면의 단계 머리 (① 불러오기, 갱신 / ② 확인 후 반영)
// AdminSection: 관리자 목록 화면 한 구역 (제목 줄, 칩, 목록, 쪽 넘김을 세로로 12px 간격)
// RetryStatus: 불러오지 못했을 때 빈 상태 상자 안에 실패 글 + [다시 시도]
// CsvButton: 제목 줄 오른쪽 [CSV 내려받기] (반영 이력, 신고 상품 관리, 활동 기록)
// AdminDeleteList: 쪽 넘김 목록 + MY 구역과 같은 지우기 (용어 추가 요청 AD-14, 이용자 의견 AD-15가 같이 씀, 설명은 함수 위)

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

// 나머지 속성(aria-labelledby, className 등)은 section에 그대로 넘김
export function AdminSection({ children, ...props }) {
  return <Section {...props}>{children}</Section>
}

export function RetryStatus({ text, onRetry }) {
  return (
    <EmptyBox>
      {text}
      <Button $size="sm" $variant="outline" onClick={onRetry}>
        다시 시도
      </Button>
    </EmptyBox>
  )
}

// download: 지금 칩 기준으로 CSV를 받는 adminApi 함수 / 받는 동안 잠금 (E5), 실패하면 알림 (401은 공통 처리 E4)
export function CsvButton({ download }) {
  const showToast = useUiStore((state) => state.showToast)
  const [isDownloading, setIsDownloading] = useState(false)

  const handleClick = async () => {
    setIsDownloading(true)
    try {
      await download()
    } catch (err) {
      if (err.response?.status !== 401) showToast(adminApi.CSV_FAIL_TEXT)
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <Button $size="sm" $variant="outline" onClick={handleClick} disabled={isDownloading}>
      <Icon name="doc" size={14} />
      CSV 내려받기
    </Button>
  )
}

const ListBox = styled.ul`
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line);
`

// label: 목록 이름 (화면 낭독기용)
export function AdminList({ label, children }) {
  return <ListBox aria-label={label}>{children}</ListBox>
}

const Item = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 8px;
`

// 체크칸 자리 (RecordRow 위 글과 높이를 맞춤)
const SelectSpot = styled.div`
  flex: none;
  margin-top: 14px;
`

const ItemBody = styled.div`
  flex: 1;
  min-width: 0;
`

// 딱지 줄: MY 목록의 상태 딱지 줄(StatusLine)과 같은 간격, 많으면 다음 줄로
const TagLine = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding-top: 8px;
`

export function AdminItem({ main, tags, sub, onClick, action, isSelectable = false, isSelected = false, onSelect, selectLabel, isDisabled = false, onRemove, removeLabel }) {
  // X는 딱지 줄 아래 줄 선 안에 두려고 RecordRow 오른쪽 칸(action)에 같이 넣음
  const rowAction =
    onRemove && !isSelectable ? (
      <RowEnd>
        {action}
        <RowRemoveButton label={removeLabel} onClick={onRemove} disabled={isDisabled} />
      </RowEnd>
    ) : (
      action
    )
  return (
    <Item>
      {isSelectable && (
        <SelectSpot>
          <Checkbox
            checked={isSelected}
            onChange={onSelect}
            isDisabled={isDisabled}
            label={<ScreenReaderText>{selectLabel}</ScreenReaderText>}
          />
        </SelectSpot>
      )}
      <ItemBody>
        {tags && <TagLine>{tags}</TagLine>}
        <RecordRow main={main} sub={sub} onClick={onClick} action={rowAction} />
      </ItemBody>
    </Item>
  )
}

const PAGE_SIZE = 20

// 고르고 지우는 관리자 목록: 20건씩 쪽 넘김 (Pager E7) + MY 구역(MY-03)과 같은 지우기
// [선택 삭제] → 줄마다 체크칸 (줄을 눌러도 체크) + [취소] [모두 선택] [N개 삭제] → 확인 창 '선택한 {itemName} N개를 삭제할까요?'
//   → deleteItems(번호 목록) → 알림 '{title}에서 N개를 삭제했어요' + 목록 다시 / [취소] → 고르기 끝
//   [모두 선택]: 이 쪽의 줄을 모두 체크, 모두 체크된 뒤 다시 누르면 모두 해제
// 줄 X (고르는 중에는 숨김) → 확인 창 '이 {itemName}을(를) 삭제할까요?' + 그 줄 위 글 → 그 1건 deleteItems → 알림 '{title}에서 삭제했어요' + 목록 다시
// 확인 창은 보내는 중에 닫히지 않음 (ConfirmDialog isPending) / 지우기 실패는 목록 아래 글 (서버 문구, 503은 관계자 안내 adminErrorText)
// 지워서 지금 쪽이 비면 마지막 쪽으로 / 쪽을 바꾸면 고른 것과 지난 오류 글은 비우고, 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert)
// 처음 열 때만 '불러오는 중' 글 (0.3초가 넘을 때만, LoadingText) / 401은 공통 처리(E4)가 /admin/login으로 보내므로 오류를 그리지 않음
// title: 구역 이름 (목록 이름, 알림 글에도 씀) / description: 제목 아래 설명 / emptyText: 0건 글
// itemName: 확인 창에서 줄 하나를 부르는 말 ('의견', '단어') / note: 확인 창 안내 글
// fetchPage({ page }) → PageInfo, deleteItems(번호 목록): adminApi 함수 / getId(item): 지울 번호
// getItemLabel(item): 체크칸, X 버튼 이름 ('{이름} 선택', '{이름} 삭제', 화면 낭독기용)
// getRow(item) → { main, sub, tags, action }: 줄에 보일 것 (AdminItem). 줄 X 확인 창에는 main을 지울 대상으로 보임
export function AdminDeleteList({ title, description, emptyText, itemName, note, fetchPage, deleteItems, getId, getItemLabel, getRow }) {
  const showToast = useUiStore((state) => state.showToast)
  const [page, setPage] = useState(1)
  // 목록: status loading / error / done, total = 전체 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [attempt, setAttempt] = useState(0)
  const [isSelecting, setIsSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  // 줄 X로 고른 한 건 (있으면 확인 창이 이 한 건만 지움)
  const [removeTarget, setRemoveTarget] = useState(null)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let isCancelled = false
    fetchPage({ page })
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
        if (!isCancelled && err.response?.status !== 401) setResult({ status: 'error', items: [], total: 0 })
      })
    return () => {
      isCancelled = true
    }
  }, [fetchPage, page, attempt])

  const stopSelecting = () => {
    setIsSelecting(false)
    setSelectedIds([])
    setError('')
  }

  const reload = () => {
    setResult(toLoading)
    stopSelecting()
    setAttempt((count) => count + 1)
  }

  // 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setSelectedIds([])
    setError('')
    setPage(value)
  }

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((one) => one !== id) : [...prev, id]))
  }

  const isAllSelected = result.items.length > 0 && result.items.every((item) => selectedIds.includes(getId(item)))
  const toggleSelectAll = () => {
    setSelectedIds(isAllSelected ? [] : result.items.map(getId))
  }

  // 확인 창이 지울 것: 줄 X면 그 한 건, 아니면 고른 것 모두
  const deleteIds = removeTarget ? [getId(removeTarget)] : selectedIds

  const closeConfirm = () => {
    setIsConfirmOpen(false)
    setRemoveTarget(null)
  }

  const handleDelete = async () => {
    setError('')
    setIsPending(true)
    try {
      await deleteItems(deleteIds)
      closeConfirm()
      showToast(removeTarget ? `${title}에서 삭제했어요` : `${title}에서 ${deleteIds.length}개를 삭제했어요`)
      reload()
    } catch (err) {
      closeConfirm()
      if (err.response?.status !== 401) setError(adminApi.adminErrorText(err, REMOVE_FAIL_TEXT))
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
    body = <RetryStatus text={`${withObjectParticle(title)} 불러오지 못했어요`} onRetry={reload} />
  } else if (result.items.length === 0) {
    body = <EmptyBox>{emptyText}</EmptyBox>
  } else {
    body = (
      <AdminList label={title}>
        {result.items.map((item) => {
          const id = getId(item)
          return (
            <AdminItem
              key={id}
              {...getRow(item)}
              isSelectable={isSelecting}
              isSelected={selectedIds.includes(id)}
              onSelect={() => toggleSelect(id)}
              selectLabel={`${getItemLabel(item)} 선택`}
              isDisabled={isPending}
              onClick={isSelecting ? () => toggleSelect(id) : undefined}
              onRemove={() => setRemoveTarget(item)}
              removeLabel={`${getItemLabel(item)} 삭제`}
            />
          )
        })}
      </AdminList>
    )
  }

  const hasItems = (result.status === 'done' || isBusy) && result.items.length > 0

  return (
    <AdminSection>
      <SectionHeader title={title} description={description} size="md">
        {hasItems && (
          <SectionActions $isBusy={isBusy} inert={isBusy}>
            {isSelecting ? (
              <>
                <Button $size="sm" $variant="ghost" onClick={stopSelecting}>
                  취소
                </Button>
                <Button $size="sm" $variant="ghost" onClick={toggleSelectAll} aria-pressed={isAllSelected}>
                  모두 선택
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
          </SectionActions>
        )}
      </SectionHeader>
      <BusyList $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </BusyList>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label={`${title} 목록 쪽`}
        disabled={result.status !== 'done' && !isBusy}
      />
      <InlineError>{error}</InlineError>

      <ConfirmDialog
        isOpen={isConfirmOpen || removeTarget !== null}
        onClose={closeConfirm}
        label={removeTarget ? `${title}에서 삭제` : `${title} 선택 삭제`}
        title={removeTarget ? `이 ${withObjectParticle(itemName)} 삭제할까요?` : `선택한 ${itemName} ${selectedIds.length}개를 삭제할까요?`}
        titleSize="lg"
        confirmLabel="삭제"
        onConfirm={handleDelete}
        isPending={isPending}
        width={460}
      >
        <DialogNote $isAlone>
          {removeTarget && (
            <>
              <b>{getRow(removeTarget).main}</b>
              <br />
            </>
          )}
          {note}
        </DialogNote>
      </ConfirmDialog>
    </AdminSection>
  )
}

// 갱신 화면 단계 머리 (① 최신 상품 불러오기, 갱신 / ② 확인 후 사이트에 반영): 검은 동그라미 번호 + 제목 + 설명
const StepBox = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: ${({ $isSpaced }) => ($isSpaced ? '8px' : '0')};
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

const StepNo = styled.span`
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--paper);
  font-family: var(--f-num);
  font-size: var(--fs-base);
  font-weight: 900;
`

// no: 단계 번호 / titleId: 제목 id (구역 aria-labelledby용) / children: 설명 / isSpaced: 아래 8px 띄움 (② 목록 위)
export function StepHead({ no, titleId, title, children, isSpaced = false }) {
  return (
    <StepBox $isSpaced={isSpaced}>
      <StepNo aria-hidden="true">{no}</StepNo>
      <div>
        <h2 id={titleId}>{title}</h2>
        <p>{children}</p>
      </div>
    </StepBox>
  )
}

// 선택 바
const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--mist);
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

// isAllSelected, onSelectAll(checked) / selectedCount: 0이면 hint 글 / isDisabled: 고를 줄이 없을 때 전체 선택 잠금 / children: 오른쪽 버튼
export function SelectBar({ isAllSelected, onSelectAll, selectedCount, hint, isDisabled = false, children }) {
  return (
    <Bar>
      <Checkbox checked={isAllSelected} onChange={onSelectAll} label="전체 선택" isDisabled={isDisabled} />
      <BarCount>
        {selectedCount > 0 ? (
          <>
            <b>{selectedCount}개</b> 선택
          </>
        ) : (
          hint
        )}
      </BarCount>
      <BarActions>{children}</BarActions>
    </Bar>
  )
}
