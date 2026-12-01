import { describe, expect, it } from 'vitest'
import {
  DOC_BY_TYPE,
  DOC_COMMON,
  DOC_SEARCH_FILTER,
  DOC_TYPES,
  getDocCheer,
  getDocList,
  getDocProgress,
  getDocTypeByJob,
  getDocTypeBySearch,
  getSafeDocType,
  sanitizeDocChecks,
} from './docs'
import { JOB_OPTIONS } from './options'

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

describe('getDocTypeByJob', () => {
  it('추천 직업 8개는 모두 서류 유형이 있다', () => {
    // Given
    const jobs = JOB_OPTIONS.map((job) => job.value)
    // When
    const result = jobs.map(getDocTypeByJob)
    // Then
    expect(result.every((type) => DOC_TYPES.includes(type))).toBe(true)
  })

  it('알바/계약직은 알바/계약직, 모르는 값은 null', () => {
    // Given
    const jobs = ['PART_TIME', undefined, 'toString']
    // When
    const result = jobs.map(getDocTypeByJob)
    // Then
    expect(result).toEqual(['알바/계약직', null, null])
  })
})

describe('getDocTypeBySearch', () => {
  it('청년/학생 지원 대상은 학생/취준생 유형이다', () => {
    // Given
    const targets = ['청년/학생']
    // When
    const result = getDocTypeBySearch(targets, [''])
    // Then
    expect(result).toBe('학생/취준생')
  })

  it('지원 대상이 없고 용도가 전월세면 전월세 유형이다', () => {
    // Given
    const purposes = ['전월세']
    // When
    const result = getDocTypeBySearch([''], purposes)
    // Then
    expect(result).toBe('전월세')
  })

  it('유형 하나로 정할 수 없으면 null', () => {
    // Given 두 유형, 직업을 알 수 없는 칩, 빈 값
    const cases = [['직장인', '사업자'], ['제한 없음'], ['']]
    // When
    const result = cases.map((targets) => getDocTypeBySearch(targets, ['']))
    // Then
    expect(result).toEqual([null, null, null])
  })
})

describe('sanitizeDocChecks', () => {
  it('유형별 체크에서 정해진 유형, 그 유형의 서류만 남긴다', () => {
    // Given
    const checks = { 직장인: { 'common-id': true, 'old-id': true }, 외계인: { 'common-id': true }, 사업자: { 'common-id': 'yes' } }
    // When
    const result = sanitizeDocChecks(checks, '직장인')
    // Then
    expect(result).toEqual({ 직장인: { 'common-id': true } })
  })

  it('예전 모양은 마지막에 고른 유형의 체크로 옮긴다', () => {
    // Given 유형 구분 없이 저장된 체크
    const checks = { 'common-id': true }
    // When
    const result = sanitizeDocChecks(checks, '사업자')
    // Then
    expect(result).toEqual({ 사업자: { 'common-id': true } })
  })
})
