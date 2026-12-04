import { describe, expect, it } from 'vitest'
import {
  buildSavePayload,
  formatMatchRate,
  getCalcState,
  getMemberAgeGroup,
  getSaveKey,
  toManWon,
} from './recommend'

// 테스트용 추천 항목: 한도 1,000만원, 최대 60개월, 예상 금리 2.0~3.0
const makeItem = (productChanges = {}, itemChanges = {}) => ({
  product: { limitAmount: 1000, termMax: 60, tags: [], ...productChanges },
  estRateMin: 2,
  estRateMax: 3,
  ...itemChanges,
})

describe('getCalcState 금액', () => {
  it('필요 금액이 한도보다 작으면 필요 금액을 원으로 넘긴다', () => {
    // Given
    const item = makeItem()
    const lastInput = { need: 500, months: 36 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result.loanAmount).toBe(5000000)
  })

  it('필요 금액이 한도보다 크면 한도를 원으로 넘긴다', () => {
    // Given
    const item = makeItem()
    const lastInput = { need: 3000, months: 36 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result.loanAmount).toBe(10000000)
  })

  it('추천받은 조건이 없으면 한도를 원으로 넘긴다', () => {
    // Given
    const item = makeItem()
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.loanAmount).toBe(10000000)
  })

  it('한도가 숫자가 아니면 필요 금액을 원으로 넘긴다', () => {
    // Given
    const item = makeItem({ limitAmount: null })
    const lastInput = { need: 3000, months: 36 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result.loanAmount).toBe(30000000)
  })

  it('필요 금액도 한도도 없으면 금액을 넘기지 않는다', () => {
    // Given
    const item = makeItem({ limitAmount: null })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result).not.toHaveProperty('loanAmount')
  })
})

describe('getCalcState 기간', () => {
  it('갚을 기간이 최대 기간보다 짧으면 갚을 기간을 넘긴다', () => {
    // Given
    const item = makeItem({ termMax: 60 })
    const lastInput = { need: 500, months: 36 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result.loanMonths).toBe(36)
  })

  it('갚을 기간이 최대 기간보다 길면 최대 기간을 넘긴다', () => {
    // Given
    const item = makeItem({ termMax: 24 })
    const lastInput = { need: 500, months: 36 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result.loanMonths).toBe(24)
  })

  it("갚을 기간이 '잘 모르겠어요'(0)이면 기간을 넘기지 않는다", () => {
    // Given
    const item = makeItem()
    const lastInput = { need: 500, months: 0 }
    // When
    const result = getCalcState(item, lastInput)
    // Then
    expect(result).not.toHaveProperty('loanMonths')
  })
})

describe('getCalcState 금리', () => {
  it('예상 금리 가운데 값을 넘긴다', () => {
    // Given
    const item = makeItem({}, { estRateMin: 2, estRateMax: 3 })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.interestRate).toBe(2.5)
  })

  it('예상 금리가 한쪽만 있으면 그 값을 넘긴다', () => {
    // Given
    const item = makeItem({}, { estRateMin: 4.5, estRateMax: null })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.interestRate).toBe(4.5)
  })

  it('예상 금리가 없으면 금리를 넘기지 않는다', () => {
    // Given
    const item = makeItem({}, { estRateMin: null, estRateMax: null })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result).not.toHaveProperty('interestRate')
  })
})

describe('getCalcState 상환 방식', () => {
  it('상환 방식이 만기일시뿐이면 BULLET을 넘긴다', () => {
    // Given
    const item = makeItem({ tags: [{ tagType: 'REPAY', tagValue: '만기일시' }] })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.repayMethod).toBe('BULLET')
  })

  it('상환 방식이 여러 개면 EQUAL_PI를 넘긴다', () => {
    // Given
    const item = makeItem({
      tags: [
        { tagType: 'REPAY', tagValue: '원리금균등' },
        { tagType: 'REPAY', tagValue: '만기일시' },
      ],
    })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.repayMethod).toBe('EQUAL_PI')
  })

  it('상환 방식 태그가 없으면 EQUAL_PI를 넘긴다', () => {
    // Given
    const item = makeItem({ tags: undefined })
    // When
    const result = getCalcState(item, null)
    // Then
    expect(result.repayMethod).toBe('EQUAL_PI')
  })
})

describe('formatMatchRate', () => {
  it('소수 추천도를 반올림한 정수로 돌려준다', () => {
    // Given
    const matchRate = 96.5
    // When
    const result = formatMatchRate(matchRate)
    // Then
    expect(result).toBe(97)
  })

  it('정수 추천도는 그대로 돌려준다', () => {
    // Given
    const matchRate = 80
    // When
    const result = formatMatchRate(matchRate)
    // Then
    expect(result).toBe(80)
  })
})

describe('toManWon', () => {
  it('100만원보다 작으면 소수 첫째 자리까지 만원으로 바꾼다', () => {
    // Given
    const won = 289000
    // When
    const result = toManWon(won)
    // Then
    expect(result).toBe(28.9)
  })

  it('100만원 이상이면 정수 만원으로 바꾼다', () => {
    // Given
    const won = 1234500
    // When
    const result = toManWon(won)
    // Then
    expect(result).toBe(123)
  })

  it('딱 떨어지는 금액은 소수점 없이 돌려준다', () => {
    // Given
    const won = 300000
    // When
    const result = toManWon(won)
    // Then
    expect(result).toBe(30)
  })
})

describe('buildSavePayload', () => {
  it('조건 4개와 순위대로 상품 번호를 담는다', () => {
    // Given
    const lastInput = { purpose: '생활비', need: 500, months: 36, job: 'OFFICE', income: 3000 }
    const items = [{ product: { productId: 7 } }, { product: { productId: 3 } }]
    // When
    const result = buildSavePayload(lastInput, items)
    // Then
    expect(result).toEqual({ purpose: '생활비', need: 500, months: 36, job: 'OFFICE', productIds: [7, 3] })
  })
})

describe('getSaveKey', () => {
  it('저장 내용이 같으면 같은 글을 돌려준다', () => {
    // Given
    const lastInput = { purpose: '생활비', need: 500, months: 36, job: 'OFFICE' }
    const items = [{ product: { productId: 7 } }, { product: { productId: 3 } }]
    // When
    const first = getSaveKey(buildSavePayload(lastInput, items))
    const second = getSaveKey(buildSavePayload({ ...lastInput }, [...items]))
    // Then
    expect(first).toBe(second)
  })

  it('금액이 다르면 다른 글을 돌려준다', () => {
    // Given
    const lastInput = { purpose: '생활비', need: 500, months: 36, job: 'OFFICE' }
    const items = [{ product: { productId: 7 } }, { product: { productId: 3 } }]
    // When
    const base = getSaveKey(buildSavePayload(lastInput, items))
    const otherNeed = getSaveKey(buildSavePayload({ ...lastInput, need: 600 }, items))
    // Then
    expect(otherNeed).not.toBe(base)
  })

  it('순위가 다르면 다른 글을 돌려준다', () => {
    // Given
    const lastInput = { purpose: '생활비', need: 500, months: 36, job: 'OFFICE' }
    const items = [{ product: { productId: 7 } }, { product: { productId: 3 } }]
    // When
    const base = getSaveKey(buildSavePayload(lastInput, items))
    const otherOrder = getSaveKey(buildSavePayload(lastInput, [...items].reverse()))
    // Then
    expect(otherOrder).not.toBe(base)
  })
})

describe('getMemberAgeGroup', () => {
  // 기준일 2026-12-04
  const today = new Date(2026, 11, 4)

  it('생일이 지나 만 34세면 YOUTH를 돌려준다', () => {
    // Given
    const user = { birthYear: '1992', birthDay: '12-04' }
    // When
    const result = getMemberAgeGroup(user, today)
    // Then
    expect(result).toBe('YOUTH')
  })

  it('생일이 지나 만 35세면 ADULT를 돌려준다', () => {
    // Given
    const user = { birthYear: '1991', birthDay: '12-04' }
    // When
    const result = getMemberAgeGroup(user, today)
    // Then
    expect(result).toBe('ADULT')
  })

  it('올해 생일 전이면 1살 빼서 만 34세 YOUTH를 돌려준다', () => {
    // Given
    const user = { birthYear: '1991', birthDay: '12-05' }
    // When
    const result = getMemberAgeGroup(user, today)
    // Then
    expect(result).toBe('YOUTH')
  })

  it('생년월일이 없는 회원이면 null을 돌려준다', () => {
    // Given
    const user = { memberNickname: '캐링', birthYear: null, birthDay: null }
    // When
    const result = getMemberAgeGroup(user, today)
    // Then
    expect(result).toBeNull()
  })

  it('비회원(user 없음)이면 null을 돌려준다', () => {
    // Given
    const user = null
    // When
    const result = getMemberAgeGroup(user, today)
    // Then
    expect(result).toBeNull()
  })
})
