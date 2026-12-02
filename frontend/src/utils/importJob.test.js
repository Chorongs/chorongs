import { describe, expect, it } from 'vitest'
import { hasBaseVersion, isRecent, isReusable } from './importJob'

const NOW = new Date('2026-12-01T12:00').getTime()

// 출처 2개를 모두 받아 온 갱신 결과
const job = (changes) => ({
  jobStatus: 'DONE',
  baseVersion: 62,
  finishedAt: '2026-12-01 09:00',
  sourceResults: [
    { source: 'KINFA', success: true },
    { source: 'FSS', success: true },
  ],
  ...changes,
})

describe('hasBaseVersion', () => {
  it('기준 버전 0도 있는 것이다', () => {
    // Given
    const value = job({ baseVersion: 0 })
    // When
    const result = hasBaseVersion(value)
    // Then
    expect(result).toBe(true)
  })

  it('기준 버전이 null이면 없는 것이다', () => {
    // Given
    const value = job({ baseVersion: null })
    // When
    const result = hasBaseVersion(value)
    // Then
    expect(result).toBe(false)
  })
})

describe('isRecent', () => {
  it('23시간 59분 전이면 24시간 안이다', () => {
    // Given
    const finishedAt = '2026-11-30 12:01'
    // When
    const result = isRecent(finishedAt, 24, NOW)
    // Then
    expect(result).toBe(true)
  })

  it('정확히 24시간 전이면 24시간 안이 아니다', () => {
    // Given
    const finishedAt = '2026-11-30 12:00'
    // When
    const result = isRecent(finishedAt, 24, NOW)
    // Then
    expect(result).toBe(false)
  })

  it('시각을 읽을 수 없으면 아니다', () => {
    // Given
    const finishedAt = 'abc'
    // When
    const result = isRecent(finishedAt, 24, NOW)
    // Then
    expect(result).toBe(false)
  })
})

describe('isReusable', () => {
  it('반영 전이고 기준 버전이 지금 사이트 버전과 같으면 다시 쓴다', () => {
    // Given
    const value = job()
    // When
    const result = isReusable(value, 62, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(true)
  })

  it('반영 전이어도 기준 버전이 지금 사이트 버전과 다르면 다시 쓰지 않는다', () => {
    // Given
    const value = job()
    // When
    const result = isReusable(value, 63, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(false)
  })

  it('고른 출처 중 못 받아 온 출처가 있으면 다시 쓰지 않는다', () => {
    // Given: 금감원 실패
    const value = job({ sourceResults: [{ source: 'KINFA', success: true }, { source: 'FSS', success: false }] })
    // When
    const result = isReusable(value, 62, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(false)
  })

  it('고른 출처를 모두 받아 왔으면 다른 출처가 실패했어도 다시 쓴다', () => {
    // Given: 서민금융만 고름, 금감원은 실패
    const value = job({ sourceResults: [{ source: 'KINFA', success: true }, { source: 'FSS', success: false }] })
    // When
    const result = isReusable(value, 62, ['KINFA'], NOW)
    // Then
    expect(result).toBe(true)
  })

  it('반영까지 마친 결과도 갱신한 지 24시간 안이면 다시 쓴다', () => {
    // Given: 3시간 전에 갱신하고 반영함 (사이트 버전은 반영으로 바뀜)
    const value = job({ jobStatus: 'PUBLISHED' })
    // When
    const result = isReusable(value, 63, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(true)
  })

  it('반영까지 마친 결과라도 24시간이 지났으면 다시 쓰지 않는다', () => {
    // Given
    const value = job({ jobStatus: 'PUBLISHED', finishedAt: '2026-11-30 11:00' })
    // When
    const result = isReusable(value, 63, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(false)
  })

  it('24시간 지나 만료된 결과는 다시 쓰지 않는다', () => {
    // Given
    const value = job({ jobStatus: 'EXPIRED' })
    // When
    const result = isReusable(value, 62, ['KINFA', 'FSS'], NOW)
    // Then
    expect(result).toBe(false)
  })

  it('작업이 없으면 출처를 고르지 않았어도 다시 쓰지 않는다', () => {
    // Given
    const value = null
    // When
    const result = isReusable(value, 62, [], NOW)
    // Then
    expect(result).toBe(false)
  })
})
