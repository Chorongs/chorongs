import styled from 'styled-components'
import { EmptyBox } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import { formatAmount, getAxis, sortByAmount, toAmount } from '../../utils/habit'

// HB-02 비고정지출 막대: 입력칸에 적은 금액을 금액 큰 순서로 한 줄씩 보여 줌. 여기서는 값을 바꾸지 않음
// 줄을 누르면 그 항목을 고르고, 고른 항목의 절약 포인트(children)를 같은 상자 아래에 보여 줌
// isReport: [PDF로 저장]의 저장용 화면 (안내 글, 누르기 없이 모든 막대를 진하게)
// items: [{ id, name, amount }] / selectedId, onSelect(id) / 막대 길이 = 금액 눈금 기준 (눈금은 utils/habit.js getAxis)
// 눈금 단위 (size는 원 기준, 큰 것부터)
const TICK_UNITS = [
  { size: 100000000, label: '억원' },
  { size: 10000, label: '만원' },
  { size: 1, label: '원' },
]
const Title = styled.h3`
  margin-bottom: 4px;
  /* 설명 없이 바로 빈 상자가 오면 20px */
  &:has(+ div) {
    margin-bottom: 20px;
  }
  font-size: var(--fs-h4);
  font-weight: 800;
`

const Guide = styled.p`
  margin-bottom: 20px;
  color: var(--cocoa);
  font-size: var(--fs-md);
`

const Chart = styled.div`
  padding: 16px 24px 12px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: var(--shadow-1);
`

// 줄과 눈금 줄이 같이 쓰는 칸 나눔. 칸 폭을 고정해 막대와 눈금의 위치를 맞춤
// 화면: 이름 | 막대 (금액은 마우스를 올릴 때 줄 위에 뜸) / 저장용 화면($isReport): 이름 | 막대 | 금액
const COLUMNS = ({ $isReport }) => `
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr)${$isReport ? ' 128px' : ''};
  column-gap: 18px;
  @media (max-width: 599px) {
    grid-template-columns: 56px minmax(0, 1fr)${$isReport ? ' 112px' : ''};
    column-gap: 8px;
    & > b {
      font-size: var(--fs-md);
    }
  }
`

// 막대 칸 오른쪽 위에 뜨는 금액: 줄에 마우스를 올리거나 키보드로 옮겼을 때만 보임
// 한 줄로 떠서 줄 높이가 늘지 않고, 안 보일 때도 글 읽기용으로는 남김
const Amount = styled.b`
  position: absolute;
  right: 0;
  bottom: calc(50% + 10px);
  z-index: 1;
  padding: 2px 10px;
  border-radius: var(--r-xs);
  background: var(--paper);
  box-shadow: var(--shadow-pop);
  font-weight: 800;
  opacity: 0;
  pointer-events: none;
  white-space: nowrap;
  @media (max-width: 599px) {
    font-size: var(--fs-md);
  }
`

// 한 줄 전체가 버튼. 고른 줄은 옅은 바탕
const Row = styled.button`
  ${COLUMNS}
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
<<<<<<< HEAD
  /* 저장용 화면의 금액 칸. '99억 9999만 9999원'처럼 긴 금액은 칸 안에서 두 줄로 */
=======
  /* '99억 9,999만 9,999원'처럼 긴 금액은 칸 안에서 두 줄로 */
>>>>>>> 27e0c32706fea8be4d64ec715898a25fa28c33d2
  & > b {
    min-width: 0;
    padding-right: 8px;
    overflow-wrap: anywhere;
    font-weight: 800;
    text-align: right;
    word-break: keep-all;
  }
  &:hover ${Amount},
  &:focus-visible ${Amount} {
    opacity: 1;
  }
`

// 막대 칸: 눈금 칸 수($count)만큼 세로선을 긋고 그 위에 막대를 둠
const Plot = styled.span`
  position: relative;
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

// 고른 항목의 절약 포인트 자리 (눈금 아래, 같은 상자)
const Detail = styled.div`
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
`

// 눈금 금액: 폭 0인 글자를 양끝 맞춤으로 놓아 글자 가운데가 세로선에 오게 함
const Axis = styled.div`
  ${COLUMNS}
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

function HabitAdjustList({ items, selectedId, onSelect, isReport = false, children }) {
  const sorted = sortByAmount(items)
  const largest = toAmount(sorted[0]?.amount)
  const axis = getAxis(largest)
  // 눈금 숫자가 길어 겹치지 않게 만원, 억원 단위로 줄여 적음
  const unit = TICK_UNITS.find(({ size }) => axis.max >= size)

  return (
    <section>
      <Title>항목별 절약 포인트</Title>
      {largest === 0 ? (
        <EmptyBox>비고정지출 금액을 넣으면 막대로 보여 드려요.</EmptyBox>
      ) : (
        <>
          {!isReport && <Guide>비고정지출 항목을 누르면 아래에 실천 포인트가 나와요. 금액은 왼쪽에서 고칠 수 있어요.</Guide>}
          <Chart>
            <ul>
              {sorted.map((item) => (
                <li key={item.id}>
                  <Row
                    $isReport={isReport}
                    {...(isReport
                      ? { as: 'div' }
                      : {
                          type: 'button',
                          'aria-pressed': item.id === selectedId,
                          disabled: toAmount(item.amount) === 0,
                          onClick: () => onSelect(item.id),
                        })}
                  >
                    <em>{item.name}</em>
                    {/* 금액은 글로 따로 있으므로 막대와 눈금은 읽어 주지 않음 */}
                    <Plot $count={axis.ticks.length - 1}>
                      <Fill
                        $percent={(toAmount(item.amount) / axis.max) * 100}
                        $isOn={isReport || item.id === selectedId}
                        aria-hidden="true"
                      />
                      {!isReport && <Amount>{formatAmount(toAmount(item.amount))}</Amount>}
                    </Plot>
                    {isReport && <b>{formatAmount(toAmount(item.amount))}</b>}
                  </Row>
                </li>
              ))}
            </ul>
            <Axis $isReport={isReport} aria-hidden="true">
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
