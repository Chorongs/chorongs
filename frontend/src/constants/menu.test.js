import { describe, expect, it } from 'vitest'
import { getAdminMenuPath, getMyMenuPath } from './menu'

describe('getMyMenuPath', () => {
  it('메뉴 key가 있으면 /my/{key} 주소다', () => {
    // Given
    const key = 'liked'
    // When
    const result = getMyMenuPath(key)
    // Then
    expect(result).toBe('/my/liked')
  })

  it('메뉴 key가 없으면 /my 주소다', () => {
    // Given
    const key = null
    // When
    const result = getMyMenuPath(key)
    // Then
    expect(result).toBe('/my')
  })
})

describe('getAdminMenuPath', () => {
  it('메뉴 key가 있으면 /admin/{key} 주소다', () => {
    // Given
    const key = 'admins'
    // When
    const result = getAdminMenuPath(key)
    // Then
    expect(result).toBe('/admin/admins')
  })

  it('메뉴 key가 없으면(상품 업데이트) /admin 주소다', () => {
    // Given
    const key = null
    // When
    const result = getAdminMenuPath(key)
    // Then
    expect(result).toBe('/admin')
  })
})
