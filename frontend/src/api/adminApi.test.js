import { describe, expect, it } from 'vitest'
import { SERVICE_DOWN_TEXT, adminErrorText, productValueFailText } from './adminApi'

// 서버 오류 응답 모양 (axios error.response)
const errorOf = (status, message) => ({ response: { status, data: message ? { message } : {} } })

describe('adminErrorText', () => {
  it('503이면 관계자 안내 문구다', () => {
    // Given
    const error = errorOf(503, 'Service Unavailable')
    // When
    const text = adminErrorText(error, '불러오지 못했어요')
    // Then
    expect(text).toBe(SERVICE_DOWN_TEXT)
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
    expect(text).toBe(`상품 값을 불러오지 못했어요. ${SERVICE_DOWN_TEXT}`)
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
