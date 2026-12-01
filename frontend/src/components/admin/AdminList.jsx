import { useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import useUiStore from '../../store/useUiStore'
import { Button, EmptyBox, RowEnd, ScreenReaderText } from '../../styles/common'
import { RecordRow, RowRemoveButton } from '../my/MySection'
import Checkbox from '../ui/Checkbox'
import Icon from '../ui/Icon'

// 관리자 목록 공통 부품: MY 구역(MY-03)과 같은 줄 모양을 관리자 목록 7개가 같이 씀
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
