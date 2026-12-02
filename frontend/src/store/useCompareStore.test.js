import { beforeEach, describe, expect, it } from 'vitest'
import useCompareStore, {
  getCompareBase,
  getCompareBlock,
  getCompareConditionText,
  getComparePage,
  getMethodLabels,
  getMethods,
  getPickBaseSlot,
  getPinnedProduct,
  getPurposes,
  hasSameMethod,
  hasSamePurpose,
  isComparing,
} from './useCompareStore'

const product = (purposes, methods) => ({
  tags: [
    ...purposes.map((tagValue) => ({ tagType: 'PURPOSE', tagValue })),
    ...methods.map((tagValue) => ({ tagType: 'REPAY', tagValue })),
  ],
})

describe('getMethods', () => {
  it('상환 방식 태그를 코드로 돌려준다', () => {
    // Given
    const target = product(['생활비'], ['원금균등'])
    // When
    const result = getMethods(target)
    // Then
    expect(result).toEqual(['EQUAL_P'])
  })

  it('비교함 상품은 담아 둔 methods를 그대로 돌려준다', () => {
    // Given
    const trayItem = { productId: 1, purposes: ['생활비'], methods: ['BULLET'] }
    // When
    const result = getMethods(trayItem)
    // Then
    expect(result).toEqual(['BULLET'])
  })

  it('방식 정보가 없는 상품은 세 방식 모두이다', () => {
    // Given
    const target = product(['생활비'], [])
    // When
    const result = getMethods(target)
    // Then
    expect(result).toEqual(['EQUAL_PI', 'EQUAL_P', 'BULLET'])
  })
})

describe('hasSameMethod', () => {
  it('상환 방식이 하나라도 겹치면 true이다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product(['생활비'], ['원리금균등', '원금균등'])
    // When
    const result = hasSameMethod(productA, productB)
    // Then
    expect(result).toBe(true)
  })

  it('각자 다른 방식 하나씩이면 false이다', () => {
    // Given
    const productA = product(['생활비'], ['만기일시'])
    const productB = product(['생활비'], ['원금균등'])
    // When
    const result = hasSameMethod(productA, productB)
    // Then
    expect(result).toBe(false)
  })

  it('한쪽이 방식 정보가 없으면 true이다', () => {
    // Given
    const productA = product(['생활비'], ['만기일시'])
    const productB = product(['생활비'], [])
    // When
    const result = hasSameMethod(productA, productB)
    // Then
    expect(result).toBe(true)
  })
})

describe('getCompareBlock', () => {
  it('용도와 상환 방식이 모두 겹치면 null이다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product(['생활비'], ['원리금균등', '만기일시'])
    // When
    const result = getCompareBlock(productA, productB)
    // Then
    expect(result).toBeNull()
  })

  it('용도가 안 겹치면 purpose이다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product(['창업'], ['원리금균등'])
    // When
    const result = getCompareBlock(productA, productB)
    // Then
    expect(result).toBe('purpose')
  })

  it('용도는 겹치고 상환 방식이 각자 다른 하나씩이면 method이다', () => {
    // Given
    const productA = product(['생활비'], ['만기일시'])
    const productB = product(['생활비'], ['원금균등'])
    // When
    const result = getCompareBlock(productA, productB)
    // Then
    expect(result).toBe('method')
  })

  it('용도도 방식도 안 겹치면 용도를 먼저 알린다', () => {
    // Given
    const productA = product(['생활비'], ['만기일시'])
    const productB = product(['창업'], ['원금균등'])
    // When
    const result = getCompareBlock(productA, productB)
    // Then
    expect(result).toBe('purpose')
  })
})

describe('getPurposes', () => {
  it('상품이 없으면 빈 목록이다', () => {
    // Given
    const target = null
    // When
    const result = getPurposes(target)
    // Then
    expect(result).toEqual([])
  })

  it('고르는 중 남은 상품은 담아 둔 purposes를 그대로 돌려준다', () => {
    // Given
    const pickItem = { productId: 1, purposes: ['생활비', '창업'], methods: ['BULLET'] }
    // When
    const result = getPurposes(pickItem)
    // Then
    expect(result).toEqual(['생활비', '창업'])
  })

  it('상품 요약은 자금 용도 태그 값만 모은다', () => {
    // Given
    const target = product(['생활비', '주거'], ['원금균등'])
    // When
    const result = getPurposes(target)
    // Then
    expect(result).toEqual(['생활비', '주거'])
  })

  it('태그가 없는 상품은 빈 목록이다', () => {
    // Given
    const target = { productId: 1 }
    // When
    const result = getPurposes(target)
    // Then
    expect(result).toEqual([])
  })
})

describe('hasSamePurpose', () => {
  it('자금 용도가 하나라도 겹치면 true이다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product(['창업', '생활비'], ['원리금균등'])
    // When
    const result = hasSamePurpose(productA, productB)
    // Then
    expect(result).toBe(true)
  })

  it('자금 용도가 하나도 안 겹치면 false이다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product(['창업'], ['원리금균등'])
    // When
    const result = hasSamePurpose(productA, productB)
    // Then
    expect(result).toBe(false)
  })

  it('자금 용도 태그가 없는 상품은 안 겹친다', () => {
    // Given
    const productA = product(['생활비'], ['원리금균등'])
    const productB = product([], ['원리금균등'])
    // When
    const result = hasSamePurpose(productA, productB)
    // Then
    expect(result).toBe(false)
  })

  it('두 상품 모두 자금 용도 태그가 없어도 안 겹친다', () => {
    // Given
    const productA = product([], ['원리금균등'])
    const productB = product([], ['원리금균등'])
    // When
    const result = hasSamePurpose(productA, productB)
    // Then
    expect(result).toBe(false)
  })
})

// 겹침 규칙의 경우별 결과는 getCompareBlock 테스트가 확인하고, 여기서는 canCompare가 감싸는 부분만 확인
describe('canCompare', () => {
  it('비교할 다른 상품이 없으면 true이다', () => {
    // Given
    const target = product(['생활비'], ['원리금균등'])
    // When
    const result = useCompareStore.getState().canCompare(target, null)
    // Then
    expect(result).toBe(true)
  })

  it('비교를 막는 이유가 있으면 false이다', () => {
    // Given
    const target = product(['생활비'], ['원리금균등'])
    const other = product(['창업'], ['원리금균등'])
    // When
    const result = useCompareStore.getState().canCompare(target, other)
    // Then
    expect(result).toBe(false)
  })
})

describe('getComparePage', () => {
  it('글자가 아니면 null이다', () => {
    // Given
    const pathname = undefined
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBeNull()
  })

  it('찜한 대출 주소는 liked이다', () => {
    // Given
    const pathname = '/my/liked'
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBe('liked')
  })

  it('맞춤 추천 아래 주소는 recommend이다', () => {
    // Given
    const pathname = '/recommend/result'
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBe('recommend')
  })

  it('상품 찾기 주소는 search이다', () => {
    // Given
    const pathname = '/search'
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBe('search')
  })

  it('비교를 담지 않는 화면(랭킹)은 null이다', () => {
    // Given
    const pathname = '/ranking'
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBeNull()
  })

  it("'/search'로 시작해도 다른 주소('/searchx')는 null이다", () => {
    // Given
    const pathname = '/searchx'
    // When
    const result = getComparePage(pathname)
    // Then
    expect(result).toBeNull()
  })
})

describe('getCompareBase', () => {
  it('고르는 중 남은 상품을 돌려준다', () => {
    // Given
    const pickBase = { productId: 1, purposes: ['생활비'], methods: ['BULLET'] }
    const state = { pickBase }
    // When
    const result = getCompareBase(state)
    // Then
    expect(result).toBe(pickBase)
  })

  it('남은 상품이 없으면 null이다', () => {
    // Given
    const state = {}
    // When
    const result = getCompareBase(state)
    // Then
    expect(result).toBeNull()
  })
})

describe('getPickBaseSlot', () => {
  it('고르는 중이 아니면 null이다', () => {
    // Given
    const state = { pickSlot: null, pickBase: { productId: 1 } }
    // When
    const result = getPickBaseSlot(state, 1)
    // Then
    expect(result).toBeNull()
  })

  it('남은 상품이 아닌 상품은 null이다', () => {
    // Given
    const state = { pickSlot: 'B', pickBase: { productId: 1 } }
    // When
    const result = getPickBaseSlot(state, 2)
    // Then
    expect(result).toBeNull()
  })

  it('B 칸을 고르는 중이면 남은 상품은 A 칸이다', () => {
    // Given
    const state = { pickSlot: 'B', pickBase: { productId: 1 } }
    // When
    const result = getPickBaseSlot(state, 1)
    // Then
    expect(result).toBe('A')
  })

  it('A 칸을 고르는 중이면 남은 상품은 B 칸이다', () => {
    // Given
    const state = { pickSlot: 'A', pickBase: { productId: 1 } }
    // When
    const result = getPickBaseSlot(state, 1)
    // Then
    expect(result).toBe('B')
  })
})

describe('getPinnedProduct', () => {
  it('남은 상품의 상세를 받았으면 그 상세를 돌려준다', () => {
    // Given
    const pickProduct = { productId: 1, productStatus: 'ACTIVE' }
    const state = { pickSlot: 'B', pickBase: { productId: 1 }, pickProduct }
    // When
    const result = getPinnedProduct(state)
    // Then
    expect(result).toBe(pickProduct)
  })

  it('고르는 중이 아니면 null이다', () => {
    // Given
    const state = { pickSlot: null, pickBase: { productId: 1 }, pickProduct: { productId: 1 } }
    // When
    const result = getPinnedProduct(state)
    // Then
    expect(result).toBeNull()
  })

  it('남은 상품이 없으면 null이다', () => {
    // Given
    const state = { pickSlot: 'B', pickBase: null, pickProduct: { productId: 1 } }
    // When
    const result = getPinnedProduct(state)
    // Then
    expect(result).toBeNull()
  })

  it('받은 상세가 다른 상품이면 null이다', () => {
    // Given
    const state = { pickSlot: 'B', pickBase: { productId: 1 }, pickProduct: { productId: 2 } }
    // When
    const result = getPinnedProduct(state)
    // Then
    expect(result).toBeNull()
  })

  it('숨김 상품이면 null이다', () => {
    // Given
    const state = { pickSlot: 'B', pickBase: { productId: 1 }, pickProduct: { productId: 1, productStatus: 'HIDDEN' } }
    // When
    const result = getPinnedProduct(state)
    // Then
    expect(result).toBeNull()
  })
})

describe('getMethodLabels', () => {
  it('상환 방식 태그를 이름 목록으로 돌려준다', () => {
    // Given
    const target = product(['생활비'], ['만기일시', '원리금균등'])
    // When
    const result = getMethodLabels(target)
    // Then
    expect(result).toEqual(['원리금균등', '만기일시'])
  })

  it('방식 정보가 없는 상품(세 방식 모두)은 빈 목록이다', () => {
    // Given
    const target = product(['생활비'], [])
    // When
    const result = getMethodLabels(target)
    // Then
    expect(result).toEqual([])
  })

  it('고르는 중 남은 상품은 담아 둔 methods로 이름을 만든다', () => {
    // Given
    const pickItem = { productId: 1, purposes: ['생활비'], methods: ['EQUAL_P'] }
    // When
    const result = getMethodLabels(pickItem)
    // Then
    expect(result).toEqual(['원금균등'])
  })
})

describe('getCompareConditionText', () => {
  it('자금 용도와 상환 방식 이름을 함께 적는다', () => {
    // Given
    const target = product(['생활비'], ['만기일시'])
    // When
    const result = getCompareConditionText(target)
    // Then
    expect(result).toBe('자금 용도(생활비)와 상환 방식(만기일시)')
  })

  it('방식 정보가 없는 상품은 방식 이름을 생략한다', () => {
    // Given
    const target = product(['생활비'], [])
    // When
    const result = getCompareConditionText(target)
    // Then
    expect(result).toBe('자금 용도(생활비)와 상환 방식')
  })

  it('용도와 방식이 여럿이면 쉼표로 잇는다', () => {
    // Given
    const target = product(['생활비', '주거'], ['원리금균등', '원금균등'])
    // When
    const result = getCompareConditionText(target)
    // Then
    expect(result).toBe('자금 용도(생활비, 주거)와 상환 방식(원리금균등, 원금균등)')
  })
})

describe('isComparing', () => {
  beforeEach(() => {
    useCompareStore.setState({ pair: [null, null], pickSlot: null, pickBase: null, pickProduct: null })
  })

  it('상품이 담긴 비교 화면이면 true이다', () => {
    // Given
    useCompareStore.setState({ pair: [1, null] })
    // When
    const result = isComparing('/compare')
    // Then
    expect(result).toBe(true)
  })

  it('담긴 상품이 없는 비교 화면이면 false이다', () => {
    // Given
    useCompareStore.setState({ pair: [null, null] })
    // When
    const result = isComparing('/compare')
    // Then
    expect(result).toBe(false)
  })

  it('한 칸을 고르러 나온 상품 찾기 화면이면 true이다', () => {
    // Given
    useCompareStore.setState({ pair: [1, null], pickSlot: 'B' })
    // When
    const result = isComparing('/search')
    // Then
    expect(result).toBe(true)
  })

  it('고르는 중이 아닌 상품 찾기 화면이면 false이다', () => {
    // Given
    useCompareStore.setState({ pair: [1, null], pickSlot: null })
    // When
    const result = isComparing('/search')
    // Then
    expect(result).toBe(false)
  })

  it('고르는 중이어도 맞춤 추천 화면이면 false이다', () => {
    // Given
    useCompareStore.setState({ pair: [1, null], pickSlot: 'B' })
    // When
    const result = isComparing('/recommend')
    // Then
    expect(result).toBe(false)
  })
})
