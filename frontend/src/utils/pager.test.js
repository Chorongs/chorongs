import { describe, expect, it } from 'vitest'
import { blockStart, nextStart, pagerRange } from './pager'

describe('blockStart', () => {
  it('3쪽은 1부터 시작하는 줄이다', () => {
    // Given
    const page = 3
    // When
    const start = blockStart(page)
    // Then
    expect(start).toBe(1)
  })

  it('12쪽은 11부터 시작하는 줄이다', () => {
    // Given
    const page = 12
    // When
    const start = blockStart(page)
    // Then
    expect(start).toBe(11)
  })
})

describe('pagerRange', () => {
  it('전체 25쪽의 첫 줄은 1부터 10까지다', () => {
    // Given
    const savedStart = 1
    // When
    const range = pagerRange(savedStart, 25, 1)
    // Then
    expect(range).toEqual({ start: 1, end: 10 })
  })

  it('마지막 줄은 10개보다 적게 전체 쪽에서 끝난다', () => {
    // Given
    const savedStart = 21
    // When
    const range = pagerRange(savedStart, 25, 21)
    // Then
    expect(range).toEqual({ start: 21, end: 25 })
  })

  it('전체 쪽 수가 기억한 첫 번호보다 작아지면 마지막 10개다', () => {
    // Given: 21부터 보다가 전체가 15쪽으로 줄고 지금 15쪽
    const savedStart = 21
    // When
    const range = pagerRange(savedStart, 15, 15)
    // Then
    expect(range).toEqual({ start: 6, end: 15 })
  })

  it('밖에서 줄 뒤쪽 쪽으로 바뀌면 그 쪽이 첫 자리다', () => {
    // Given: 1부터 보다가 15쪽으로 바뀜
    const savedStart = 1
    // When
    const range = pagerRange(savedStart, 30, 15)
    // Then
    expect(range.start).toBe(15)
  })

  it('밖에서 줄 앞쪽 쪽으로 바뀌면 그 쪽이 마지막 자리다', () => {
    // Given: 21부터 보다가 15쪽으로 바뀜
    const savedStart = 21
    // When
    const range = pagerRange(savedStart, 30, 15)
    // Then
    expect(range.start).toBe(6)
  })
})

describe('nextStart', () => {
  it('줄의 끝 번호로 가면 그 쪽이 첫 자리다', () => {
    // Given: [1]부터 [10]까지, 전체 30쪽
    const range = { start: 1, end: 10 }
    // When
    const start = nextStart(10, range, 30)
    // Then
    expect(start).toBe(10)
  })

  it('가운데 번호로 가면 줄이 그대로다', () => {
    // Given
    const range = { start: 1, end: 10 }
    // When
    const start = nextStart(5, range, 30)
    // Then
    expect(start).toBe(1)
  })

  it('첫 쪽이 1이 아닌 줄의 첫 번호로 가면 그 쪽이 마지막 자리다', () => {
    // Given: [10]부터 [19]까지
    const range = { start: 10, end: 19 }
    // When
    const start = nextStart(10, range, 30)
    // Then
    expect(start).toBe(1)
  })

  it('마지막 쪽이 든 줄의 끝 번호로 가도 줄이 그대로다', () => {
    // Given: [21]부터 [30]까지, 전체 30쪽
    const range = { start: 21, end: 30 }
    // When
    const start = nextStart(30, range, 30)
    // Then
    expect(start).toBe(21)
  })
})
