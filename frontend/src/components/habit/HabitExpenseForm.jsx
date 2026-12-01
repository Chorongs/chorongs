import { useRef, useState } from 'react'
import styled from 'styled-components'
import useUiStore from '../../store/useUiStore'
import { Button, IconButton } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import {
  AMOUNT_CAP_MESSAGE,
  formatReadableWon,
  hasItemName,
  MAX_AMOUNT,
  MAX_ITEMS,
  MAX_NAME_LENGTH,
  MIN_AMOUNT,
} from '../../utils/habit'
import Icon from '../ui/Icon'
import NumberField from '../ui/NumberField'

// HB-03 지출 항목 입력 (고정지출, 비고정지출에 하나씩). 값은 부모가 관리
// items: [{ id, name, amount, lock }] / lock이 있는 줄(대출 상환, 저축)은 이름 고정이라 지우기 없음
// isFull: 항목이 20개 / allItems: 화면에서 숨긴 줄까지 담은 목록 (이름 중복 확인) / onChangeAmount(id, 금액), onRemove(id), onAdd(이름, 금액)
// 모양은 시안 .hb-col: 흰 테두리 상자 안에 [이름 | 금액 원 ×] 한 줄씩, 아래 추가 줄과 합계
const LOCKED_NOTES = { loan: '원금+이자', save: '적금·비상금' }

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

const Title = styled.h3`
  color: ${({ $isFixed }) => ($isFixed ? 'var(--bad)' : 'var(--ink)')};
  font-size: var(--fs-xl);
  font-weight: 800;
  & > small {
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

// 제목 바로 아래 안내 (시안 .hb-col > .hint)
const ColumnHint = styled(Hint)`
  margin-top: -6px;
`

// 이름 칸 안: 이름 아래에 작은 글(원금+이자, 적금·비상금)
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

// 칸 끝 지우기 X (시안 .del-x). 지울 수 없는 줄은 같은 너비의 빈 자리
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
  font-weight: 500;
  outline: none;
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
  onChangeAmount,
  onRemove,
  onAdd,
}) {
  const showToast = useUiStore((state) => state.showToast)
  const nameRef = useRef(null)
  const amountRef = useRef(null)
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')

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
      showToast('이미 똑같은 항목이 있어요')
      nameRef.current.focus()
      return
    }
    if (isFull) {
      showToast(`항목은 최대 ${MAX_ITEMS}개까지 추가할 수 있어요`)
      return
    }
    // 금액을 안 적었거나 1,000원 미만이면 추가하지 않고 금액 칸으로 보냄
    if (amount === '' || amount < MIN_AMOUNT) {
      showToast(amount === '' ? '금액을 입력해 주세요' : `${formatNumber(MIN_AMOUNT)}원 이상 입력해 주세요`)
      amountRef.current.querySelector('input').focus()
      return
    }
    onAdd(trimmed, amount)
    setName('')
    setAmount('')
    showToast(`${trimmed}을(를) 추가했어요`)
  }

  return (
    <Wrap>
      <Title $isFixed={isFixed}>
        {title}
        {note && <small>{note}</small>}
      </Title>
      <ColumnHint>{hint}</ColumnHint>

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
        {total >= 10000 && <small>{formatReadableWon(total)}</small>}
      </Total>
    </Wrap>
  )
}

export default HabitExpenseForm
