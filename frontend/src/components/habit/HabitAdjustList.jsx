import styled from 'styled-components'
import { formatNumber } from '../../utils/format'
import { formatAmount, getAxis, toAmount } from '../../utils/habit'

// HB-02 비고정지출 막대: 왼쪽에 적은 금액을 금액 큰 순서로 한 줄씩 보여 줌. 여기서는 값을 바꾸지 않음
// 줄을 누르면 그 항목을 고르고, 고른 항목의 실천 포인트(children)를 같은 상자 아래에 보여 줌
// items: [{ id, name, amount }] / selectedId, onSelect(id) / 막대 길이 = 금액 눈금 기준 (눈금은 utils/habit.js getAxis)
// 눈금 단위 (size는 만원 기준, 큰 것부터)
const TICK_UNITS = [
  { size: 100000000, label: '조원' },
  { size: 10000, label: '억원' },
  { size: 1, label: '만원' },
]
const Title = styled.h3`
  margin-bottom: 4px;
  font-size: var(--fs-h4);
  font-weight: 800;
`

const Guide = styled.p`
  margin-bottom: 10px;
  color: var(--cocoa);
  font-size: var(--fs-md);
`

const Empty = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
`

const Chart = styled.div`
  padding: 16px 24px 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: var(--shadow-1);
`

// 줄과 눈금 줄이 같이 쓰는 칸 나눔: 이름 | 막대 | 금액. 칸 폭을 고정해 막대와 눈금의 위치를 맞춤
const columns = `
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) 96px;
  column-gap: 18px;
  @media (max-width: 599px) {
    grid-template-columns: 56px minmax(0, 1fr) 92px;
    column-gap: 8px;
    & > b {
      font-size: var(--fs-md);
    }
  }
`

// 한 줄 전체가 버튼. 고른 줄은 옅은 바탕
const Row = styled.button`
  ${columns}
  width: 100%;
  align-items: center;
  min-height: 44px;
  padding: 0;
  border-radius: var(--r-xs);
  font-size: var(--fs-lg);
  text-align: left;
  &:hover:not(:disabled),
  &[aria-pressed='true'] {
    background: var(--mist);
  }
  &:disabled {
    cursor: default;
  }
  & > em {
    min-width: 0;
    padding-left: 8px;
    overflow-wrap: anywhere;
    color: var(--cocoa);
    font-style: normal;
    font-weight: 700;
  }
  /* '99억 9,999만원'처럼 긴 금액은 띄어쓰기에서 두 줄로 */
  & > b {
    min-width: 0;
    padding-right: 8px;
    overflow-wrap: anywhere;
    font-weight: 800;
    text-align: right;
    word-break: keep-all;
  }
`

// 막대 칸: 눈금 칸 수($count)만큼 세로선을 긋고 그 위에 막대를 둠
const Plot = styled.span`
  display: flex;
  align-self: stretch;
  align-items: center;
  background: linear-gradient(to right, var(--line) 1px, transparent 1px) repeat-x;
  background-size: calc((100% - 1px) / ${({ $count }) => $count}) 100%;
`

const Fill = styled.span`
  display: block;
  width: ${({ $percent }) => $percent}%;
  height: 14px;
  border-radius: 0 var(--r-pill) var(--r-pill) 0;
  background: var(--brand-strong);
  opacity: ${({ $isOn }) => ($isOn ? 1 : 0.45)};
`

// 고른 항목의 실천 포인트 자리 (눈금 아래, 같은 상자)
const Detail = styled.div`
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
`

// 눈금 금액: 폭 0인 글자를 양끝 맞춤으로 놓아 글자 가운데가 세로선에 오게 함
const Axis = styled.div`
  ${columns}
  padding-top: 6px;
  color: var(--cocoa);
  font-family: var(--f-num);
  font-size: var(--fs-xs);
  font-weight: 700;
  & > div {
    display: flex;
    grid-column: 2;
    justify-content: space-between;
  }
  & > div > span {
    display: flex;
    justify-content: center;
    width: 0;
    white-space: nowrap;
  }
`

const Unit = styled.p`
  margin-top: 6px;
  color: var(--muted);
  font-size: var(--fs-xs);
  text-align: right;
`

function HabitAdjustList({ items, selectedId, onSelect, children }) {
  // 금액 큰 순서 (같으면 적은 순서 그대로)
  const sorted = [...items].sort((a, b) => toAmount(b.amount) - toAmount(a.amount))
  const largest = toAmount(sorted[0]?.amount)
  const axis = getAxis(largest)
  // 눈금 숫자가 길어 겹치지 않게 1억 이상이면 '억원', 1조 이상이면 '조원' 단위로 줄여 적음
  const unit = TICK_UNITS.find(({ size }) => axis.max >= size) ?? TICK_UNITS.at(-1)

  return (
    <section>
      <Title>항목별 절약 포인트</Title>
      {largest === 0 ? (
        <Empty>비고정지출 금액을 넣으면 막대로 보여 드려요.</Empty>
      ) : (
        <>
          <Guide>비고정지출 항목을 누르면 아래에 실천 포인트가 나와요. 금액은 왼쪽에서 고칠 수 있어요.</Guide>
          <Chart>
            <ul>
              {sorted.map((item) => (
                <li key={item.id}>
                  <Row
                    type="button"
                    aria-pressed={item.id === selectedId}
                    disabled={toAmount(item.amount) === 0}
                    onClick={() => onSelect(item.id)}
                  >
                    <em>{item.name}</em>
                    {/* 금액은 옆에 글로 있으므로 막대와 눈금은 읽어 주지 않음 */}
                    <Plot $count={axis.ticks.length - 1} aria-hidden="true">
                      <Fill $percent={(toAmount(item.amount) / axis.max) * 100} $isOn={item.id === selectedId} />
                    </Plot>
                    <b>{formatAmount(toAmount(item.amount))}</b>
                  </Row>
                </li>
              ))}
            </ul>
            <Axis aria-hidden="true">
              <div>
                {axis.ticks.map((tick) => (
                  <span key={tick}>{formatNumber(tick / unit.size)}</span>
                ))}
              </div>
            </Axis>
            <Unit>단위: {unit.label}</Unit>
            {children && <Detail>{children}</Detail>}
          </Chart>
        </>
      )}
    </section>
  )
}

export default HabitAdjustList
