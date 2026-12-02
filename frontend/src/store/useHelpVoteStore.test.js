import { describe, expect, it } from 'vitest'
import { getVoteKey } from './useHelpVoteStore'

describe('getVoteKey', () => {
  it("평가 종류와 대상 키를 ':'로 잇는다", () => {
    // Given
    const type = 'FAQ'
    const targetKey = 101
    // When
    const result = getVoteKey(type, targetKey)
    // Then
    expect(result).toBe('FAQ:101')
  })

  it('대상 키가 같아도 종류가 다르면 다른 키다', () => {
    // Given
    const targetKey = 7
    // When
    const faqKey = getVoteKey('FAQ', targetKey)
    const termKey = getVoteKey('TERM', targetKey)
    // Then
    expect(termKey).not.toBe(faqKey)
  })
})
