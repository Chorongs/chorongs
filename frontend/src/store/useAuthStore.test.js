import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearMemberData, reloadToMainWithToast, takeReloadToast } from './useAuthStore'
import useCompareStore from './useCompareStore'
import { useRecommendStore } from './useRecommendStore'

// 테스트는 브라우저가 아닌 node에서 돌아서 sessionStorage를 메모리 대용품으로 바꿔 씀
// 스토어(persist)가 처음 만들어질 때 이 대용품에 저장하도록 import보다 먼저 바꿈
const storage = vi.hoisted(() => {
  const items = new Map()
  const memoryStorage = {
    getItem: (key) => (items.has(key) ? items.get(key) : null),
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: (key) => items.delete(key),
    clear: () => items.clear(),
  }
  vi.stubGlobal('sessionStorage', memoryStorage)
  return memoryStorage
})

beforeEach(() => {
  storage.clear()
  vi.stubGlobal('sessionStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// 아래 clearMemberData의 '저장값을 지운다' 테스트는 스토어가 이 대용품에 썼다는 것이 전제 (안 썼으면 처음부터 비어 있어 그냥 통과)
describe('저장소 대용품', () => {
  it('추천 입력을 바꾸면 대용품에 저장된다', () => {
    // Given
    const input = { income: 3000 }
    // When
    useRecommendStore.getState().setInput(input)
    // Then
    expect(storage.getItem('recommend-storage')).not.toBeNull()
  })

  it('비교 화면 상품을 고르면 대용품에 저장된다', () => {
    // Given
    const [productA, productB] = [1, 2]
    // When
    useCompareStore.getState().setPair(productA, productB)
    // Then
    expect(storage.getItem('chorong-compare')).not.toBeNull()
  })
})

describe('clearMemberData', () => {
  it('추천 입력 저장값을 지운다', () => {
    // Given
    useRecommendStore.getState().setInput({ income: 3000 })
    // When
    clearMemberData()
    // Then
    expect(storage.getItem('recommend-storage')).toBeNull()
  })

  it('신용 진단 답을 지운다', () => {
    // Given
    storage.setItem('creditAnswers', JSON.stringify({ q1: 'A' }))
    // When
    clearMemberData()
    // Then
    expect(storage.getItem('creditAnswers')).toBeNull()
  })

  it('소비 습관 입력을 지운다', () => {
    // Given
    storage.setItem('habitInput', JSON.stringify({ income: 2000000 }))
    // When
    clearMemberData()
    // Then
    expect(storage.getItem('habitInput')).toBeNull()
  })

  it('비교 화면 상품 저장값을 지운다', () => {
    // Given
    useCompareStore.getState().setPair(1, 2)
    // When
    clearMemberData()
    // Then
    expect(storage.getItem('chorong-compare')).toBeNull()
  })

  it('메모리의 추천 결과를 비운다', () => {
    // Given
    useRecommendStore.setState({ result: { items: [] } })
    // When
    clearMemberData()
    // Then
    expect(useRecommendStore.getState().result).toBeNull()
  })

  it('메모리의 비교 화면 두 상품을 비운다', () => {
    // Given
    useCompareStore.getState().setPair(1, 2)
    // When
    clearMemberData()
    // Then
    expect(useCompareStore.getState().pair).toEqual([null, null])
  })

  it('비교할 상품을 고르는 중이면 끈다', () => {
    // Given
    useCompareStore.getState().setPickSlot('B')
    // When
    clearMemberData()
    // Then
    expect(useCompareStore.getState().pickSlot).toBeNull()
  })
})

describe('takeReloadToast', () => {
  it('적어 둔 알림 글을 돌려준다', () => {
    // Given
    storage.setItem('chorong-reload-toast', '로그아웃했어요')
    // When
    const message = takeReloadToast()
    // Then
    expect(message).toBe('로그아웃했어요')
  })

  it('꺼낸 알림 글은 지운다', () => {
    // Given
    storage.setItem('chorong-reload-toast', '로그아웃했어요')
    // When
    takeReloadToast()
    // Then
    expect(storage.getItem('chorong-reload-toast')).toBeNull()
  })

  it('적어 둔 글이 없으면 null이다', () => {
    // Given
    storage.removeItem('chorong-reload-toast')
    // When
    const message = takeReloadToast()
    // Then
    expect(message).toBeNull()
  })
})

describe('reloadToMainWithToast', () => {
  beforeEach(() => {
    // 실제로 새로고침하지 않고 replace에 넘긴 주소만 기록함
    vi.stubGlobal('window', { location: { replace: vi.fn() } })
  })

  it('알림 글을 sessionStorage에 적는다', () => {
    // Given
    const message = '탈퇴했어요'
    // When
    reloadToMainWithToast(message)
    // Then
    expect(storage.getItem('chorong-reload-toast')).toBe('탈퇴했어요')
  })

  it('메인(/)으로 새로고침한다', () => {
    // Given
    const message = '로그아웃했어요'
    // When
    reloadToMainWithToast(message)
    // Then
    expect(window.location.replace).toHaveBeenCalledWith('/')
  })
})
