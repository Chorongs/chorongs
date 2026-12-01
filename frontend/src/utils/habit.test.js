import { describe, expect, it } from 'vitest'
import {
  capInput,
  formatAmount,
  getAxis,
  getBreakdown,
  getFixedTotal,
  getGoalMessage,
  getGoalPlan,
  getLeft,
  getSavingTips,
  getTopSpending,
  toAmount,
  roundAmount,
  hasItemName,
  getPartItems,
  formatSigned,
  sortByAmount,
  sumOf,
} from './habit'

// 실수령 200, 고정 65(대출 상환 20, 저축 5, 월세 40), 비고정 60(식비 50, 교통 10)
const makeInput = (patch = {}) => ({
  hasLoan: true,
  income: 200,
  goal: '',
  fixed: [
    { id: 1, name: '월세', amount: 40 },
    { id: 2, name: '대출 상환', amount: 20, lock: 'loan' },
    { id: 3, name: '저축', amount: 5, lock: 'save' },
  ],
  variable: [
    { id: 4, name: '식비', amount: 50 },
    { id: 5, name: '교통', amount: 10 },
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

describe('toAmount 소수와 최솟값', () => {
  it('1만원 미만은 0이다', () => {
    // Given
    const value = 0.5
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(0)
  })

  it('소수 첫째 자리 금액은 그대로 둔다', () => {
    // Given
    const value = 3.5
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(3.5)
  })

  it('1만원은 인정한다', () => {
    // Given
    const value = 1
    // When
    const result = toAmount(value)
    // Then
    expect(result).toBe(1)
  })
})

describe('roundAmount', () => {
  it('소수 더하기 오차를 없앤다', () => {
    // Given
    const value = 1.1 + 2.2
    // When
    const result = roundAmount(value)
    // Then
    expect(result).toBe(3.3)
  })
})

describe('소수 금액 계산', () => {
  const patch = {
    income: 10.3,
    goal: 8,
    fixed: [{ id: 1, name: '월세', amount: 1.1 }],
    variable: [{ id: 4, name: '식비', amount: 2.2 }],
  }

  it('남는 돈은 소수 첫째 자리로 알려 준다', () => {
    // Given
    const input = makeInput(patch)
    // When
    const result = getLeft(input)
    // Then
    expect(result).toBe(7)
  })

  it('필요한 금액은 소수 첫째 자리로 알려 준다', () => {
    // Given
    const input = makeInput({ ...patch, goal: 7.3 })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.shortfall).toBe(0.3)
  })

  it('초과한 금액은 소수 첫째 자리로 알려 준다', () => {
    // Given
    const input = makeInput({ ...patch, income: 3 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.over).toBe(0.3)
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
  it('상한을 넘는 실수령액은 10조(1,000,000,000만원)로 맞춘다', () => {
    // Given
    const input = makeInput({ income: 2000000000 })
    // When
    const result = capInput(input)
    // Then
    expect(result.income).toBe(1000000000)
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
    const input = makeInput({ variable: [{ id: 4, name: '식비', amount: 2000000000 }] })
    // When
    const result = capInput(input)
    // Then
    expect(result.variable[0].amount).toBe(1000000000)
  })

  it('상한을 넘는 목표는 10조로 맞춘다', () => {
    // Given
    const input = makeInput({ goal: 2000000000 })
    // When
    const result = capInput(input)
    // Then
    expect(result.goal).toBe(1000000000)
  })
})

describe('getFixedTotal', () => {
  it('대출 있음이면 대출 상환까지 더한다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getFixedTotal(input)
    // Then
    expect(result).toBe(65)
  })

  it('대출 없음이면 대출 상환을 뺀다', () => {
    // Given
    const input = makeInput({ hasLoan: false })
    // When
    const result = getFixedTotal(input)
    // Then
    expect(result).toBe(45)
  })
})

describe('getLeft', () => {
  it('실수령액에서 고정지출과 비고정지출을 뺀다', () => {
    // Given
    const input = makeInput()
    // When
    const result = getLeft(input)
    // Then
    expect(result).toBe(75)
  })

  it('지출이 더 많으면 음수다', () => {
    // Given
    const input = makeInput({ income: 100 })
    // When
    const result = getLeft(input)
    // Then
    expect(result).toBe(-25)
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
    const items = [{ amount: 5 }, { amount: '' }, { amount: 40 }]
    // When
    const result = sortByAmount(items)
    // Then
    expect(result.map((item) => item.amount)).toEqual([40, 5, ''])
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
    const input = makeInput({ variable: [{ id: 4, name: '식비', amount: '' }, { id: 5, name: '교통', amount: 10 }] })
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
    const value = 46
    // When
    const result = formatSigned(value)
    // Then
    expect(result).toBe('+46만원')
  })

  it('음수는 -만 붙는다', () => {
    // Given
    const value = -15
    // When
    const result = formatSigned(value)
    // Then
    expect(result).toBe('-15만원')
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
        { id: 4, name: '기타', amount: 5 },
        { id: 5, name: '교통', amount: 10 },
        { id: 6, name: '식비', amount: 50 },
        { id: 7, name: '사치·여가', amount: 20 },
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
    const input = makeInput({ income: 100 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').amount).toBe(-25)
  })

  it('지출이 실수령액보다 많으면 이름은 초과 지출이다', () => {
    // Given
    const input = makeInput({ income: 100 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').label).toBe('초과 지출')
  })

  it('음수 남는 돈의 비율은 실수령액에서 모자란 비율이다', () => {
    // Given
    const input = makeInput({ income: 100 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').percent).toBe(-25)
  })

  it('음수 비율은 -100을 넘어도 그대로 보여 준다', () => {
    // Given
    const input = makeInput({ income: 50 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.find((part) => part.key === 'left').percent).toBe(-150)
  })

  it('지출이 더 많아도 고정, 비고정지출 비율의 합은 100이다', () => {
    // Given
    const input = makeInput({ income: 100 })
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
    const input = makeInput({ income: 1000, variable: [{ id: 4, name: '식비', amount: 934 }] })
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
    const input = makeInput({ income: 50 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.save.percent).toBe(10)
  })

  it('0.5%보다 작은 비율은 소수 한 자리로 알려 준다', () => {
    // Given
    const input = makeInput({ income: 2000 })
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
    const input = makeInput({ income: 2 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.save.percent).toBe(100)
  })

  it('지출이 실수령액보다 많으면 넘친 금액을 알려 준다', () => {
    // Given
    const input = makeInput({ income: 100 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.over).toBe(25)
  })

  it('조각 길이의 합은 100이다', () => {
    // Given
    const input = makeInput({ income: 100 })
    // When
    const result = getBreakdown(input)
    // Then
    expect(result.parts.reduce((total, part) => total + part.width, 0)).toBeCloseTo(100)
  })
})

describe('formatAmount', () => {
  it('1조 이상은 조와 억으로 적는다', () => {
    // Given
    const value = 250000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('2조 5,000억원')
  })

  it('조로 딱 떨어지면 조만 적는다', () => {
    // Given
    const value = 1000000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('10조원')
  })

  it('1조보다 작으면 억과 만원으로 적는다', () => {
    // Given
    const value = 12000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('1억 2,000만원')
  })

  it('음수도 조와 억으로 적는다', () => {
    // Given
    const value = -250000000
    // When
    const result = formatAmount(value)
    // Then
    expect(result).toBe('-2조 5,000억원')
  })
})

describe('getAxis', () => {
  it('끝값은 가장 큰 금액이 들어가는 눈금이다', () => {
    // Given
    const maxAmount = 45
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.max).toBe(50)
  })

  it('눈금은 0부터 같은 간격이다', () => {
    // Given
    const maxAmount = 45
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.ticks).toEqual([0, 10, 20, 30, 40, 50])
  })

  it('작은 금액은 1만원 간격이다', () => {
    // Given
    const maxAmount = 3
    // When
    const result = getAxis(maxAmount)
    // Then
    expect(result.ticks).toEqual([0, 1, 2, 3])
  })
})

describe('getSavingTips', () => {
  it('식비에는 배달 줄이기를 알려 준다', () => {
    // Given
    const item = { name: '식비', amount: 45 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('배달 줄이기')
  })

  it('교통에는 택시 대신 버스를 알려 준다', () => {
    // Given
    const item = { name: '교통', amount: 10 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('택시 대신 버스')
  })

  it('이름에 낱말이 들어 있으면 그 종류로 본다', () => {
    // Given
    const item = { name: '사치·여가', amount: 25 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('구독 정리')
  })

  it('아낄 수 있는 금액보다 적게 쓰면 금액 예시는 뺀다', () => {
    // Given
    const item = { name: '식비', amount: 7 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result.map((tip) => tip.title)).toEqual(['장보기'])
  })

  it('모르는 이름에는 공통 꿀팁을 알려 준다', () => {
    // Given
    const item = { name: '병원', amount: 20 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result[0].title).toBe('돌아보기')
  })

  it('반려동물에는 사료와 병원비 꿀팁을 알려 준다', () => {
    // Given
    const item = { name: '반려동물', amount: 20 }
    // When
    const result = getSavingTips(item)
    // Then
    expect(result.map((tip) => tip.title)).toEqual(['사료 묶음 구매', '병원비 대비'])
  })

  it('강아지 밥은 식비가 아니라 반려동물로 본다', () => {
    // Given
    const item = { name: '강아지 밥', amount: 20 }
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
    const input = makeInput({ goal: 70 })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.status).toBe('met')
  })

  it('모자라면 더 아껴야 할 금액을 알려 준다', () => {
    // Given
    const input = makeInput({ goal: 90 })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.shortfall).toBe(15)
  })

  it('비고정지출보다 많이 모자라면 short다', () => {
    // Given
    const input = makeInput({ goal: 140 })
    // When
    const result = getGoalPlan(input)
    // Then
    expect(result.status).toBe('short')
  })
})

describe('getGoalMessage', () => {
  it('줄여야 하는 금액을 한 문장으로 알려 준다', () => {
    // Given
    const plan = getGoalPlan(makeInput({ goal: 90 }))
    // When
    const result = getGoalMessage(plan)
    // Then
    expect(result.title).toBe('15만원을 줄여야 해요!')
  })
})
