import styled from 'styled-components'
import { ScreenReaderText } from '../../styles/common'
import { RecordRow } from '../my/MySection'
import Checkbox from '../ui/Checkbox'

// 관리자 목록 공통 부품: MY 구역(MY-03)과 같은 줄 모양을 관리자 목록 7개가 같이 씀
// AdminList: 목록 틀 (위 선 1px, MY 목록과 같음)
// AdminItem: 한 줄 = MY RecordRow (위 굵은 글 main / 아래 작은 글 sub / 오른쪽 action, onClick이 있으면 줄 전체가 버튼, 마우스를 올리면 위 글 주황)
//   tags: 딱지는 MY 목록(최근 본 대출, 찜, 저장한 추천 결과)처럼 줄 위에 따로 한 줄 (위 글 옆에 두면 좁은 화면에서 말줄임에 잘림)
//   isSelectable이면 앞에 체크칸 (공통 Checkbox UI-12, 칸 이름은 화면 낭독기용 selectLabel)
// SelectBar: 늘 보이는 선택 바 (전체 선택 체크 + 안내 글 + 오른쪽 버튼): 확인이 주 작업인 목록(자동 판매 종료, 갱신 비교)에서
//   지우기만 있는 목록은 MY처럼 제목 줄 [선택 삭제] → 체크칸 (SelectBar 안 씀)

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

export function AdminItem({ main, tags, sub, onClick, action, isSelectable = false, isSelected = false, onSelect, selectLabel, isDisabled = false }) {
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
        <RecordRow main={main} sub={sub} onClick={onClick} action={action} />
      </ItemBody>
    </Item>
  )
}

// 선택 바
const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 10px 12px;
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
