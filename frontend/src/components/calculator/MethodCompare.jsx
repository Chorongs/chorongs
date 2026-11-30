import styled from 'styled-components'
import { formatMoney } from '../../utils/format'
import HBar from '../chart/HBar'
import SectionHeader from '../common/SectionHeader'

// CA-06 방식별 총이자: 같은 입력으로 상환 방식 4개의 총이자를 가로 막대 4줄로 (CH-02 HBar), 지금 방식은 주황 강조
// interests: getMethodInterests 결과 [{ code, label, totalInterest }, 체증식은 growth, wantedGrowth도] (계산이 안 되는 방식은 totalInterest가 null이라 '계산 불가') / currentMethod: 지금 고른 방식 코드
// 총이자 글은 4줄 모두 만원 단위로 반올림해 씀 (원 단위로 떨어지는 방식과 만원으로 떨어지는 방식이 섞여 보이지 않게)
const toManWonText = (won) => formatMoney(Math.round(won / 10000), '만원')

const Bars = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`

// 체증식 이름 아래 작은 글: 계산에 쓴 연 증가율 (이름 칸이 좁아 한 줄 아래로)
const GrowthNote = styled.small`
  display: block;
  color: var(--muted);
  font-size: var(--fs-xs);
  font-weight: 600;
`

// 막대 아래 체증식 안내: 계산 기준 + 증가율을 낮춰 계산했으면 그 사유
const Notes = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 16px;
  color: var(--muted);
  font-size: var(--fs-xs);
  line-height: 1.55;
`

const getLabel = (item) =>
  item.growth === undefined ? (
    item.label
  ) : (
    <>
      {item.label}
      <GrowthNote>증가율 {item.growth}% 기준</GrowthNote>
    </>
  )

function MethodCompare({ interests, currentMethod }) {
  const max = Math.max(0, ...interests.map((item) => item.totalInterest ?? 0))
  const graduated = interests.find((item) => item.growth !== undefined)

  return (
    <section>
      <SectionHeader title="방식별 총이자" description="지금 입력한 값을 상환 방식만 바꿔 계산했어요." />
      <Bars>
        {interests.map((item) => (
          <HBar
            key={item.code}
            label={getLabel(item)}
            value={item.totalInterest ?? 0}
            max={max}
            valueText={item.totalInterest === null ? '계산 불가' : toManWonText(item.totalInterest)}
            isActive={item.code === currentMethod}
          />
        ))}
      </Bars>
      {graduated && (
        <Notes>
          {graduated.totalInterest !== null && graduated.growth < graduated.wantedGrowth && (
            <p>
              ※ 기본값으로 설정한 연 증가율 {graduated.wantedGrowth}%로는 계산할 수 없어, 계산할 수 있는 가장 큰{' '}
              {graduated.growth}%로 계산했어요.
            </p>
          )}
          <p>
            ※ 체증식은 매년 연 증가율만큼 납입액이 늘어난다고 보고 계산했어요. 실제 상품은 증가 방식이 달라 납입액이 다를
            수 있어요.
          </p>
        </Notes>
      )}
    </section>
  )
}

export default MethodCompare
