import { describe, expect, it } from 'vitest'
import {
  DOC_BY_TYPE,
  DOC_COMMON,
  DOC_SEARCH_FILTER,
  DOC_TYPES,
  getDocCheer,
  getDocList,
  getDocProgress,
  getSafeDocType,
} from './docs'

describe('getSafeDocType', () => {
  it('정해진 유형이 아니면 기본값 직장인을 쓴다', () => {
    // Given
    const wrong = ['외계인', undefined, '']
    // When
    const result = wrong.map(getSafeDocType)
    // Then
    expect(result).toEqual(['직장인', '직장인', '직장인'])
  })
})

describe('유형 목록', () => {
  it('모든 유형에 서류 목록과 검색 필터가 있다', () => {
    // Given
    const types = DOC_TYPES
    // When
    const missing = types.filter((type) => !(DOC_BY_TYPE[type]?.length > 0) || !DOC_SEARCH_FILTER[type])
    // Then
    expect(missing).toEqual([])
  })

  it('지원 대상 필터 값은 DB가 정한 칩 값만 쓴다', () => {
    // Given DB가 정한 지원 대상 칩 7개
    const targetChips = ['제한 없음', '저신용/서민', '직장인', '사업자', '청년/학생', '특별 지원 대상', '기타']
    // When
    const values = DOC_TYPES.map((type) => DOC_SEARCH_FILTER[type]).filter((filter) => filter.key === 'target').map((filter) => filter.value)
    // Then
    expect(values.every((value) => targetChips.includes(value))).toBe(true)
  })
})

describe('getDocList', () => {
  it('서류 목록은 공통 서류 + 그 유형 서류다', () => {
    // Given
    const type = '사업자'
    // When
    const result = getDocList(type)
    // Then
    expect(result).toHaveLength(DOC_COMMON.length + DOC_BY_TYPE.사업자.length)
  })

  it('서류 id는 모든 유형에서 겹치지 않는다 (저장 키라서)', () => {
    // Given
    const all = [...DOC_COMMON, ...DOC_TYPES.flatMap((type) => DOC_BY_TYPE[type])]
    // When
    const ids = all.map((doc) => doc.id)
    // Then
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('getDocProgress', () => {
  it('체크한 서류만 세고 없는 옛 id는 세지 않는다', () => {
    // Given 직장인 서류 6개 중 2개 + 없는 id 1개
    const checks = { 'common-id': true, 'worker-employment': true, 'old-id': true }
    // When
    const result = getDocProgress('직장인', checks)
    // Then
    expect(result).toEqual({ total: 6, done: 2, percent: 33 })
  })

  it('체크가 비어 있거나 없어도 0%다 (0으로 나누지 않음)', () => {
    // Given
    const checksList = [{}, undefined]
    // When
    const percents = checksList.map((checks) => getDocProgress('직장인', checks).percent)
    // Then
    expect(percents).toEqual([0, 0])
  })
})

describe('getDocCheer', () => {
  it('응원 문구는 위에서부터 먼저 맞는 것을 쓴다', () => {
    // Given 서류 6개
    const total = 6
    // When
    const result = [6, 0, 1, 5, 3, 2].map((done) => getDocCheer(done, total))
    // Then
    expect(result).toEqual([
      '준비 끝! 서류가 다 모였어요 🎉',
      '하나씩 체크해 보세요',
      '좋아요, 첫 서류 준비 완료!',
      '거의 다 왔어요, 조금만 더!',
      '벌써 절반 넘게 왔어요',
      '차곡차곡 잘 쌓이고 있어요',
    ])
  })
})
