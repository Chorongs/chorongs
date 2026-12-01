import { create } from 'zustand'
import { getMyFeedback } from '../api/helpApi'
import useAuthStore from './useAuthStore'

// 내가 누른 도움말 평가 (CM-19, 회원 전용). 저장 안 함: 서버에서 받아 화면에만 둠
// votes: { 'FAQ:101': 'UP', 'TERM:7': '' } ('' = 이번에 취소함) / status: idle, loading, done
export const getVoteKey = (type, targetKey) => `${type}:${targetKey}`

const EMPTY = { votes: {}, status: 'idle' }

const useHelpVoteStore = create((set, get) => ({
  ...EMPTY,

  // 평가 버튼 여러 개가 한꺼번에 불러도 요청은 한 번. 실패하면 다음에 버튼이 그려질 때 다시 받음
  load: async () => {
    if (get().status !== 'idle') return
    set({ status: 'loading' })
    try {
      const list = await getMyFeedback()
      // 받는 사이에 로그인이 풀렸으면 버림
      if (useAuthStore.getState().status !== 'member') return
      const fromServer = Object.fromEntries((list ?? []).map((item) => [getVoteKey(item.type, item.targetKey), item.vote]))
      // 받는 사이에 누른 것이 있으면 그것이 더 새 값
      set((state) => ({ votes: { ...fromServer, ...state.votes }, status: 'done' }))
    } catch {
      set({ status: 'idle' })
    }
  },

  setVote: (type, targetKey, vote) => set((state) => ({ votes: { ...state.votes, [getVoteKey(type, targetKey)]: vote } })),
}))

// 로그인이 풀리면 앞 회원의 표시를 비움
useAuthStore.subscribe((state, prevState) => {
  if (prevState.status === 'member' && state.status !== 'member') useHelpVoteStore.setState(EMPTY)
})

export default useHelpVoteStore
