import { useId, useRef, useState } from 'react'
import styled from 'styled-components'
import useUiStore from '../../store/useUiStore'
import { Button, IconButton } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import {
  AMOUNT_CAP_MESSAGE,
  formatReadableWon,
  formatSubWon,
  hasItemName,
  isSmallAmount,
  isBlankAmount,
  EMPTY_AMOUNT_TEXT,
  MAX_AMOUNT,
  MAX_ITEMS,
  MAX_NAME_LENGTH,
  MIN_AMOUNT,
} from '../../utils/habit'
import Icon from '../ui/Icon'
import NumberField from '../ui/NumberField'

// HB-03 지출 항목 입력 (고정지출, 비고정지출에 하나씩). 값과 접힘은 부모가 관리
// items: [{ id, name, amount, lock }] / lock이 있는 줄(대출 상환)은 이름 고정이라 지우기 없음
// isFull: 보이는 항목이 20개 / allItems: 화면에서 숨긴 줄까지 담은 목록 (이름 중복 확인)
// loanError: 대출 상환 칸의 필수 입력 경고 / isChecked: [추천받기]를 눌렀음 (1,000원 미만 줄에 경고)
// isOpen, onToggle: 접고 펴기 (DSR 계산기의 대출 상자처럼) / onChangeAmount(id, 금액), onRemove(id), onAdd(이름, 금액), onClear()
// 접혀 있고 항목이 없으면 [+ ○○ 항목 추가] 버튼만, 항목이 있으면 제목과 합계 줄만 보임
// 대출 상환 줄이 있는 상자(대출 있어요의 고정지출)는 접지 않고 늘 펴 둠 (접기 버튼 없음)
const LOCKED_NOTES = { loan: '원금+이자' }

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  @media (max-width: 899px) {
    padding: 18px;
  }
`

// 접힌 빈 상자 자리의 버튼
const OpenButton = styled(Button)`
  width: 100%;
`

// 제목 줄: 누르면 접고 폄. [제목 | (접었을 때 합계) | 화살표]
const HeadButton = styled.button.attrs({ type: 'button' })`
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 0;
  text-align: left;
  & > span:first-child {
    margin-right: auto;
  }
  & > b {
    color: var(--ink);
    font-family: var(--f-num);
    font-size: var(--fs-base);
    font-weight: 800;
  }
  & > i {
    display: inline-flex;
    flex: none;
    color: var(--muted);
    transition: transform var(--t-pop);
  }
  &[aria-expanded='false'] > i {
    transform: rotate(-90deg);
  }
`

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  &[hidden] {
    display: none;
  }
`

// 안내 글과 [모두 지우기]
const HintRow = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  & > button {
    flex: none;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
    text-decoration: underline;
  }
  & > button:hover {
    color: var(--bad);
  }
`

const Title = styled.h3`
  color: ${({ $isFixed }) => ($isFixed ? 'var(--bad)' : 'var(--ink)')};
  font-size: var(--fs-xl);
  font-weight: 800;
  & small {
    margin-left: 4px;
    font-size: var(--fs-xs);
    font-weight: 600;
    opacity: 0.8;
  }
`

const Hint = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.55;
`

// 이름 칸 안: 이름 아래에 작은 글(대출 상환의 원금+이자)
const LabelStack = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  max-width: 100%;
  line-height: 1.2;
  & > small {
    color: var(--muted);
    font-size: var(--fs-2xs);
    font-weight: 600;
  }
`

// 줄의 이름 칸은 96 (좁은 화면은 72, 60), 긴 이름은 말줄임
const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  & label {
    width: 96px;
    min-width: 0;
    overflow: hidden;
  }
  & label > span > span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* 100억원(10,000,000,000)이 잘리지 않게 숫자를 조금 작게 하고 여백을 줄임 */
  & input {
    padding: 0 4px 0 8px;
    font-size: var(--fs-lg);
  }
  & input + span {
    padding: 0 8px 0 0;
  }
  /* 입력 칸이 좁은 폭: 이름 칸도 줄임 */
  @media (max-width: 420px), (min-width: 900px) and (max-width: 1100px) {
    & label {
      width: 72px;
      min-width: 72px;
      padding: 0 8px;
    }
  }
  /* 아주 좁은 휴대폰 */
  @media (max-width: 379px) {
    & label {
      width: 60px;
      min-width: 60px;
      padding: 0 6px;
    }
    & input {
      padding: 0 2px 0 6px;
      font-size: var(--fs-sm);
    }
  }
`

// 칸 끝 지우기 X. 지울 수 없는 줄은 같은 너비의 빈 자리
const DeleteButton = styled(IconButton)`
  flex: none;
  align-self: center;
  margin: 0 6px 0 -6px;
  color: var(--muted);
  &:hover:not(:disabled) {
    background: var(--bad-soft);
    color: var(--bad);
  }
`

const DeleteSpace = styled.span`
  flex: none;
  width: 36px;
  margin: 0 6px 0 -6px;
`

const AddForm = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  /* 금액 칸 아래 경고가 떠도 [+ 추가] 버튼이 움직이지 않게 위쪽에 맞춤 */
  align-items: start;
  gap: 8px;
  padding-top: 4px;
  & > button {
    padding: 0 16px;
  }
  & input[inputmode] {
    padding: 0 10px 0 14px;
  }
`

const NameInput = styled.input`
  grid-column: 1 / -1;
  width: 100%;
  min-width: 0;
  height: 48px;
  padding: 0 14px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-sm);
  background: var(--paper);
  color: var(--ink);
  font-size: var(--fs-lg);
  font-weight: 600;
  &:focus {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px var(--brand-soft);
  }
  &::placeholder {
    color: var(--muted);
    font-size: var(--fs-base);
  }
`

// 눈에는 안 보이고 화면 읽기용 이름만 남김
const NoLabel = styled.div`
  position: relative;
  min-width: 0;
  & label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`

const Total = styled.div`
  display: flex;
  flex-wrap: wrap;
  & > small {
    width: 100%;
    color: var(--cocoa);
    font-family: var(--f-num);
    font-size: var(--fs-sm);
    font-weight: 600;
    text-align: right;
  }
  align-items: baseline;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font-size: var(--fs-md);
  font-weight: 800;
  & > b {
    min-width: 0;
    overflow-wrap: anywhere;
    font-family: var(--f-num);
    font-size: var(--fs-h4);
    font-weight: 900;
    text-align: right;
  }
`

function HabitExpenseForm({
  title,
  note,
  hint,
  isFixed = false,
  items,
  allItems,
  total,
  isFull,
  isOpen,
  loanError,
  isChecked,
  onToggle,
  onChangeAmount,
  onRemove,
  onAdd,
  onClear,
}) {
  const showToast = useUiStore((state) => state.showToast)
  const nameRef = useRef(null)
  const amountRef = useRef(null)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const bodyId = useId()

  // [+ 추가] 또는 Enter
  const handleSubmit = (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      showToast('항목 이름을 적어 주세요')
      nameRef.current.focus()
      return
    }
    if (hasItemName(allItems, trimmed)) {
      // 화면에 없는데 겹치는 것은 숨은 대출 상환 줄뿐
      showToast(hasItemName(items, trimmed) ? '이미 똑같은 항목이 있어요' : "대출 상환은 '대출 있어요'에서 적어 주세요")
      nameRef.current.focus()
      return
    }
    if (isFull) {
      showToast(`항목은 최대 ${MAX_ITEMS}개까지 추가할 수 있어요`)
      return
    }
    // 금액을 안 적었거나(0원 포함) 1,000원 미만이면 추가하지 않고 금액 칸으로 보냄
    if (amount === '' || amount < MIN_AMOUNT) {
      showToast(isBlankAmount(amount) ? EMPTY_AMOUNT_TEXT : `${formatNumber(MIN_AMOUNT)}원 이상 입력해 주세요`)
      amountRef.current.querySelector('input').focus()
      return
    }
    onAdd(trimmed, amount)
    setName('')
    setAmount('')
    showToast(`${trimmed}을(를) 추가했어요`)
  }

  const getRowError = (item) => {
    if (item.lock === 'loan') return loanError
    if (!isChecked || !isSmallAmount(item.amount)) return ''
    return isBlankAmount(item.amount) ? EMPTY_AMOUNT_TEXT : `${formatNumber(MIN_AMOUNT)}원 이상 입력해 주세요`
  }

  // 대출 상환은 꼭 넣어야 해서 늘 보임
  const isPinned = items.some((item) => item.lock === 'loan')
  const isShown = isPinned || isOpen
  const heading = (
    <span>
      {title}
      {note && <small>{note}</small>}
    </span>
  )

  if (!isShown && items.length === 0) {
    return (
      <OpenButton $variant="outline" aria-expanded={false} onClick={onToggle}>
        + {title} 항목 추가
      </OpenButton>
    )
  }

  return (
    <Wrap>
      <Title $isFixed={isFixed}>
        {isPinned ? (
          heading
        ) : (
          <HeadButton aria-expanded={isOpen} aria-controls={bodyId} onClick={onToggle}>
            {heading}
            {!isOpen && <b>{formatNumber(total)}원</b>}
            <i aria-hidden="true">
              <Icon name="chevron_down" />
            </i>
          </HeadButton>
        )}
      </Title>

      <Body id={bodyId} hidden={!isShown}>
        <HintRow>
          <Hint>{hint}</Hint>
          <button type="button" onClick={onClear}>
            모두 지우기
          </button>
        </HintRow>

        <List>
          {items.map((item) => (
            <NumberField
              key={item.id}
              isLabelInside
              label={
                <LabelStack>
                  <span title={item.name}>{item.name}</span>
                  {item.lock && <small>{LOCKED_NOTES[item.lock]}</small>}
                </LabelStack>
              }
              unit="원"
              hasComma
              showReadable
              formatReadable={formatReadableWon}
              placeholder="0"
              min={MIN_AMOUNT}
              max={MAX_AMOUNT}
              capMessage={AMOUNT_CAP_MESSAGE}
              value={item.amount}
              error={getRowError(item)}
              onChange={(value) => onChangeAmount(item.id, value)}
              trailing={
                item.lock ? (
                  <DeleteSpace />
                ) : (
                  <DeleteButton aria-label={`${item.name} 지우기`} onClick={() => onRemove(item.id)}>
                    <Icon name="close" size={16} />
                  </DeleteButton>
                )
              }
            />
          ))}
          {items.length === 0 && <Hint>아래에서 항목을 추가해 주세요.</Hint>}
        </List>

        <AddForm onSubmit={handleSubmit} noValidate>
          <NameInput
            ref={nameRef}
            type="text"
            maxLength={MAX_NAME_LENGTH}
            autoComplete="off"
            aria-label={`${title} 항목 이름`}
            placeholder={isFixed ? '예: 관리비' : '예: 커피'}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <NoLabel ref={amountRef}>
            <NumberField
              label={`${title} 금액`}
              unit="원"
              hasComma
              showReadable
              formatReadable={formatReadableWon}
              placeholder="금액"
              min={MIN_AMOUNT}
              max={MAX_AMOUNT}
              capMessage={AMOUNT_CAP_MESSAGE}
              value={amount}
              onChange={setAmount}
            />
          </NoLabel>
          <Button type="submit" $variant="outline">
            + 추가
          </Button>
        </AddForm>

        <Total>
          <span>{title} 합계</span>
          <b>{formatNumber(total)}원</b>
          <small>{formatSubWon(total)}</small>
        </Total>
      </Body>
    </Wrap>
  )
}

export default HabitExpenseForm
