import { describe, expect, it } from 'vitest'
import {
  capInput,
  formatAmount,
  formatReadableWon,
  getAxis,
  getBreakdown,
  getFixedTotal,
  getGoalMessage,
  getGoalPlan,
  getLeft,
  getSavingTips,
  getTopSpending,
  toAmount,
  hasItemName,
  getPartItems,
  formatSigned,
  sortByAmount,
  sumOf,
} from './habit'

// 테스트 금액은 원 단위. 읽기 쉽게 만원(MAN)을 곱해 적음
const MAN = 10000

// 실수령 200만, 고정 65만(대출 상환 20만, 저축 5만, 월세 40만), 비고정 60만(식비 50만, 교통 10만)
const makeInput = (patch = {}) => ({
  hasLoan: true,
  income: 200 * MAN,
  goal: '',
  fixed: [
    { id: 1, name: '월세', amount: 40 * MAN },
    { id: 2, name: '대출 상환', amount: 20 * MAN, lock: 'loan' },
    { id: 3, name: '저축', amount: 5 * MAN, lock: 'save' },
  ],
  variable: [
    { id: 4, name: '식비', amount: 50 * MAN },
    { id: 5, name: '교통', amount: 10 * MAN },
  ],
  ...patch,
})

describe('toAmount', () => {
  it('빈 값은 0이다', () => {
    // Given
    const value = ''
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(0)
  })

  it('음수는 0이다', () => {
    // Given
    const value = -5
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(0)
  })
})

describe('toAmount 최솟값', () => {
  it('1,000원 미만은 0이다', () => {
    // Given
    const value = 999
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(0)
  })

  it('1,000원은 인정한다', () => {
    // Given
    const value = 1000
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(1000)
  })
})

describe('hasItemName', () => {
  const items = [{ id: 1, name: '교통' }, { id: 2, name: 'OTT 구독' }]

  it('같은 이름이 있으면 true다', () => {
    // Given
    const name = '교통'
    // When
    const result = hasItemName(items, name)
    // Then
    expect(result).toBe(true)
  })

  it('띄어쓰기와 대소문자만 다르면 같은 이름이다', () => {
    // Given
    const name = 'ott구독'
    // When
    const result = hasItemName(items, name)
    // Then
    expect(result).toBe(true)
  })

  it('이름이 다르면 false다', () => {
    // Given
    const name = '교통비'
    // When
    const result = hasItemName(items, name)
    // Then
    expect(result).toBe(false)
  })
})

describe('capInput', () => {
  it('상한을 넘는 실수령액은 10조원으로 맞춘다', () => {
    // Given
    const input = makeInput({ income: 20000000000000 })
    // When
    const result = capInput(input)
    // Then
    expect(result.income).toBe(10000000000000)
  })

  it('빈 목표는 그대로 둔다', () => {
    // Given
    const input = makeInput({ goal: '' })
    // When
    const result = capInput(input)
    // Then
    expect(result.goal).toBe('')
  })

  it('상한을 넘는 항목 금액은 10조로 맞춘다', () => {
    // Given
    const input = makeInput({ variable: [{ id: 4, name: '식비', amount: 20000000000000 }] })
    // When
    const result = capInput(input)
    // Then
    expect(result.variable[0].amount).toBe(10000000000000)
  })

  it('상한을 넘는 목표는 10조로 맞춘다', () => {
    // Given
    const input = makeInput({ goal: 20000000000000 })
    // When
    const result = capInput(input)
    // Then
    expect(result.goal).toBe(10000000000000)
  })
})

describe('getFixedTotal', () => {
  it('대출 있음이면 대출 상환까지 더한다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getFixedTotal(input)
    // Then
    expect(result).toBe(65 * MAN)
  })

  it('대출 없음이면 대출 상환을 뺀다', () => {
    // Given
    const input = makeInput({ hasLoan: false })
    // When
    const result = getFixedTotal(input)
    // Then
    expect(result).toBe(45 * MAN)
  })
})

describe('getLeft', () => {
  it('실수령액에서 고정지출과 비고정지출을 뺀다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getLeft(input)
    // Then
    expect(result).toBe(75 * MAN)
  })

  it('지출이 더 많으면 음수다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getLeft(input)
    // Then
    expect(result).toBe(-25 * MAN)
  })
})

describe('sumOf', () => {
  it('숫자들을 더한다', () => {
    // Given
    const values = [1, 2, 3]
    // When
    const result = sumOf(values)
    // Then
    expect(result).toBe(6)
  })
})

describe('sortByAmount', () => {
  it('금액이 큰 순서로 놓고 빈 값은 0으로 본다', () => {
    // Given
    const items = [{ amount: 5 * MAN }, { amount: '' }, { amount: 40 * MAN }]
    // When
    const result = sortByAmount(items)
    // Then
    expect(result.map((item) => item.amount)).toEqual([40 * MAN, 5 * MAN, ''])
  })
})

describe('getPartItems', () => {
  it('고정지출 항목을 금액 큰 순서로 알려 준다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getPartItems(input, 'fixed')
    // Then
    expect(result.map((item) => item.name)).toEqual(['월세', '대출 상환', '저축'])
  })

  it('대출 없음이면 대출 상환을 뺀다', () => {
    // Given
    const input = makeInput({ hasLoan: false })
    // When
    const result = getPartItems(input, 'fixed')
    // Then
    expect(result.map((item) => item.name)).toEqual(['월세', '저축'])
  })

  it('금액이 없는 항목은 뺀다', () => {
    // Given
    const input = makeInput({ variable: [{ id: 4, name: '식비', amount: '' }, { id: 5, name: '교통', amount: 10 * MAN }] })
    // When
    const result = getPartItems(input, 'variable')
    // Then
    expect(result.map((item) => item.name)).toEqual(['교통'])
  })

  it('남는 돈 조각은 항목이 없다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getPartItems(input, 'left')
    // Then
    expect(result).toEqual([])
  })
})

describe('formatSigned', () => {
  it('양수에는 +를 붙인다', () => {
    // Given
    const value = 460000
    // When
    const result = formatSigned(value)
    // Then
    expect(result).toBe('+460,000원')
  })

  it('음수는 -만 붙는다', () => {
    // Given
    const value = -150000
    // When
    const result = formatSigned(value)
    // Then
    expect(result).toBe('-150,000원')
  })
})

describe('getTopSpending', () => {
  it('고정지출은 빼고 비고정지출만 알려 준다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getTopSpending(input)
    // Then
    expect(result.map((item) => item.name)).toEqual(['식비', '교통'])
  })

  it('금액이 큰 순서로 2개까지만 알려 준다', () => {
    // Given
    const input = makeInput({
      variable: [
        { id: 4, name: '기타', amount: 5 * MAN },
        { id: 5, name: '교통', amount: 10 * MAN },
        { id: 6, name: '식비', amount: 50 * MAN },
        { id: 7, name: '사치·여가', amount: 20 * MAN },
      ],
    })
    // When
    const result = getTopSpending(input)
    // Then
    expect(result.map((item) => item.name)).toEqual(['식비', '사치·여가'])
  })

})

// 실수령 200, 고정 65(대출 상환 20, 저축 5), 비고정 60, 남는 돈 75
describe('getBreakdown', () => {
  it('실수령액이 없으면 null이다', () => {
    // Given
    const input = makeInput({ income: '' })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result).toBeNull()
  })

  it('비율은 고정지출, 비고정지출, 남는 돈의 실수령액 기준이다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.map((part) => part.percent)).toEqual([33, 30, 37])
  })

  it('지출이 실수령액보다 많으면 남는 돈은 음수 금액이다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').amount).toBe(-25 * MAN)
  })

  it('지출이 실수령액보다 많으면 이름은 초과 지출이다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').label).toBe('초과 지출')
  })

  it('음수 남는 돈의 비율은 실수령액에서 모자란 비율이다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').percent).toBe(-25)
  })

  it('음수 비율은 -100을 넘어도 그대로 보여 준다', () => {
    // Given
    const input = makeInput({ income: 50 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').percent).toBe(-150)
  })

  it('지출이 더 많아도 고정, 비고정지출 비율의 합은 100이다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.filter((part) => part.percent > 0).reduce((total, part) => total + part.percent, 0)).toBe(100)
  })

  it('반올림해도 비율의 합은 100이다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.reduce((total, part) => total + part.percent, 0)).toBe(100)
  })

  it('소수 비율이 섞여도 합은 100이다', () => {
    // Given
    const input = makeInput({ income: 1000 * MAN, variable: [{ id: 4, name: '식비', amount: 934 * MAN }] })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.reduce((total, part) => total + part.percent, 0)).toBeCloseTo(100)
  })

  it('대출 상환 비중은 실수령액에서 상환액이 차지하는 비율이다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.loan.percent).toBe(10)
  })

  it('저축률은 실수령액에서 저축이 차지하는 비율이다', () => {
    // Given
    const input = makeInput({ income: 50 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.save.percent).toBe(10)
  })

  it('0.5%보다 작은 비율은 소수 한 자리로 알려 준다', () => {
    // Given
    const input = makeInput({ income: 2000 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.save.percent).toBe(0.3)
  })

  it('대출이 없으면 대출 상환 비중이 없다', () => {
    // Given
    const input = makeInput({ hasLoan: false })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.loan).toBeNull()
  })

  it('저축률은 100을 넘지 않는다', () => {
    // Given
    const input = makeInput({ income: 2 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.save.percent).toBe(100)
  })

  it('지출이 실수령액보다 많으면 넘친 금액을 알려 준다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.over).toBe(25 * MAN)
  })

  it('조각 길이의 합은 100이다', () => {
    // Given
    const input = makeInput({ income: 100 * MAN })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.reduce((total, part) => total + part.width, 0)).toBeCloseTo(100)
  })
})

describe('formatReadableWon', () => {
  it('1만원은 1만원으로 적는다', () => {
    // Given
    const value = 10000
    // When
    const result = formatReadableWon(value)
    // Then
    expect(result).toBe('1만원')
  })

  it('1억 미만도 만과 원으로 끊어 적는다', () => {
    // Given
    const value = 455000
    // When
    const result = formatReadableWon(value)
    // Then
    expect(result).toBe('45만 5000원')
  })

  it('만 자리가 천의 배수면 천만으로 줄인다', () => {
    // Given
    const value = 1030000000
    // When
    const result = formatReadableWon(value)
    // Then
    expect(result).toBe('10억 3천만원')
  })

  it('조, 억, 만을 띄어 적는다', () => {
    // Given
    const value = 9004049990000
    // When
    const result = formatReadableWon(value)
    // Then
    expect(result).toBe('9조 40억 4999만원')
  })
})

describe('formatAmount', () => {
  it('1억 미만은 쉼표를 넣은 원으로 적는다', () => {
    // Given
    const value = 455000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('455,000원')
  })

  it('1억 이상은 억과 만으로 붙여 적는다', () => {
    // Given
    const value = 345000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('3억 4500만원')
  })

  it('만 아래 금액이 남으면 뒤에 붙인다', () => {
    // Given
    const value = 100005000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('1억 5000원')
  })

  it('조로 딱 떨어지면 조만 적는다', () => {
    // Given
    const value = 10000000000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('10조원')
  })

  it('음수도 억과 만으로 적는다', () => {
    // Given
    const value = -250000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('-2억 5천만원')
  })
})

describe('getAxis', () => {
  it('끝값은 가장 큰 금액이 들어가는 눈금이다', () => {
    // Given
    const maxAmount = 45 * MAN
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.max).toBe(50 * MAN)
  })

  it('눈금은 0부터 같은 간격이다', () => {
    // Given
    const maxAmount = 45 * MAN
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.ticks).toEqual([0, 10, 20, 30, 40, 50].map((tick) => tick * MAN))
  })

  it('작은 금액은 1,000원 간격이다', () => {
    // Given
    const maxAmount = 3000
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.ticks).toEqual([0, 1000, 2000, 3000])
  })
})

describe('getSavingTips', () => {
  it('식비에는 배달 줄이기를 알려 준다', () => {
    // Given
    const item = { name: '식비', amount: 45 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('배달 줄이기')
  })

  it('교통에는 택시 대신 버스를 알려 준다', () => {
    // Given
    const item = { name: '교통', amount: 10 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('택시 대신 버스')
  })

  it('이름에 낱말이 들어 있으면 그 종류로 본다', () => {
    // Given
    const item = { name: '사치·여가', amount: 25 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('구독 정리')
  })

  it('아낄 수 있는 금액보다 적게 쓰면 금액 예시는 뺀다', () => {
    // Given
    const item = { name: '식비', amount: 7 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result.map((tip) => tip.title)).toEqual(['장보기'])
  })

  it('모르는 이름에는 공통 꿀팁을 알려 준다', () => {
    // Given
    const item = { name: '병원', amount: 20 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('돌아보기')
  })

  it('반려동물에는 사료와 병원비 꿀팁을 알려 준다', () => {
    // Given
    const item = { name: '반려동물', amount: 20 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result.map((tip) => tip.title)).toEqual(['사료 묶음 구매', '병원비 대비'])
  })

  it('강아지 밥은 식비가 아니라 반려동물로 본다', () => {
    // Given
    const item = { name: '강아지 밥', amount: 20 * MAN }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('사료 묶음 구매')
  })
})

// 지금 남는 돈 75, 비고정지출 합계 60
describe('getGoalPlan', () => {
  it('남는 돈이 목표 이상이면 달성이다', () => {
    // Given
    const input = makeInput({ goal: 70 * MAN })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.status).toBe('met')
  })

  it('모자라면 더 아껴야 할 금액을 알려 준다', () => {
    // Given
    const input = makeInput({ goal: 90 * MAN })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.shortfall).toBe(15 * MAN)
  })

  it('비고정지출보다 많이 모자라면 short다', () => {
    // Given
    const input = makeInput({ goal: 140 * MAN })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.status).toBe('short')
  })
})

describe('getGoalMessage', () => {
  it('줄여야 하는 금액을 한 문장으로 알려 준다', () => {
    // Given
    const plan = getGoalPlan(makeInput({ goal: 90 * MAN }))
    // When
    const result = getGoalMessage(plan)
    // Then
    expect(result.title).toBe('150,000원을 줄여야 해요!')
  })
})
