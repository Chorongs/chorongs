import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLoginUrl, RETURN_PATH_KEY } from './authApi'

// 테스트는 브라우저가 아닌 node에서 돌아서 sessionStorage는 메모리 대용품, window는 location만 있는 가짜 객체로 바꿔 씀
const createMemoryStorage = () => {
  const items = new Map()
  return {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
    clear: () => items.clear(),
  }
}

let storage

beforeEach(() => {
  storage = createMemoryStorage()
  vi.stubGlobal('sessionStorage', storage)
  // 서버 주소로 화면째 이동하는 대신 href 값만 바뀌게 함
  vi.stubGlobal('window', { location: { href: '' } })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getLoginUrl', () => {
  it("'/'로 시작하는 사이트 안 주소는 sessionStorage에 기억한다", () => {
    // Given
    const returnPath = '/compare'
    // When
    getLoginUrl('kakao', returnPath)
    // Then
    expect(storage.getItem(RETURN_PATH_KEY)).toBe('/compare')
  })

  it("'//'로 시작하는 다른 사이트 주소는 기억하지 않는다", () => {
    // Given
    const returnPath = '//evil.example.com'
    // When
    getLoginUrl('kakao', returnPath)
    // Then
    expect(storage.getItem(RETURN_PATH_KEY)).toBeNull()
  })

  it('사이트 밖 주소(https://...)면 전에 기억한 주소를 지운다', () => {
    // Given
    storage.setItem(RETURN_PATH_KEY, '/search')
    // When
    getLoginUrl('kakao', 'https://evil.example.com')
    // Then
    expect(storage.getItem(RETURN_PATH_KEY)).toBeNull()
  })

  it('돌아갈 주소를 안 주면 전에 기억한 주소를 지운다', () => {
    // Given
    storage.setItem(RETURN_PATH_KEY, '/search')
    // When
    getLoginUrl('naver')
    // Then
    expect(storage.getItem(RETURN_PATH_KEY)).toBeNull()
  })

  it('고른 소셜 로그인 서버 주소로 이동한다', () => {
    // Given
    const provider = 'naver'
    // When
    getLoginUrl(provider, '/my')
    // Then
    expect(window.location.href.endsWith('/oauth2/authorization/naver')).toBe(true)
  })
})
