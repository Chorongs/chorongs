import { describe, expect, it } from 'vitest'
import { adminErrorText, isServiceDown, productValueFailText } from './adminApi'

// 서버 오류 응답 모양 (axios error.response)
const errorOf = (status, message) => ({ response: { status, data: message ? { message } : {} } })

describe('isServiceDown', () => {
  it('503이면 true이다', () => {
    // Given
    const error = errorOf(503)
    // When
    const result = isServiceDown(error)
    // Then
    expect(result).toBe(true)
  })

  it('503이 아니면 false이다', () => {
    // Given
    const error = errorOf(500)
    // When
    const result = isServiceDown(error)
    // Then
    expect(result).toBe(false)
  })

  it('응답 없이 끊기면 false이다', () => {
    // Given
    const error = {}
    // When
    const result = isServiceDown(error)
    // Then
    expect(result).toBe(false)
  })

  it('오류 값이 없으면 false이다', () => {
    // Given
    const error = undefined
    // When
    const result = isServiceDown(error)
    // Then
    expect(result).toBe(false)
  })
})

describe('adminErrorText', () => {
  it('503이면 관계자 안내 문구다', () => {
    // Given
    const error = errorOf(503, 'Service Unavailable')
    // When
    const text = adminErrorText(error, '불러오지 못했어요')
    // Then
    expect(text).toBe('잠시 뒤 다시 시도해 주세요. 계속 안 되면 관계자에게 알려 주세요')
  })

  it('503이 아니면 서버 문구다', () => {
    // Given
    const error = errorOf(409, '다른 관리자가 먼저 처리했어요')
    // When
    const text = adminErrorText(error, '불러오지 못했어요')
    // Then
    expect(text).toBe('다른 관리자가 먼저 처리했어요')
  })

  it('서버 문구가 없으면 정한 문구다', () => {
    // Given: 응답 없이 끊김
    const error = {}
    // When
    const text = adminErrorText(error, '불러오지 못했어요')
    // Then
    expect(text).toBe('불러오지 못했어요')
  })
})

describe('productValueFailText', () => {
  it('데이터 서버가 꺼졌으면 관계자 안내를 붙인다', () => {
    // Given
    const isDown = true
    // When
    const text = productValueFailText(isDown)
    // Then
    expect(text).toBe('상품 값을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요. 계속 안 되면 관계자에게 알려 주세요')
  })

  it('그 밖의 실패면 불러오지 못했다는 글만이다', () => {
    // Given
    const isDown = false
    // When
    const text = productValueFailText(isDown)
    // Then
    expect(text).toBe('상품 값을 불러오지 못했어요')
  })
})
