import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DOC_TYPE_DEFAULT, getSafeDocType, sanitizeDocChecks } from '../constants/docs'

// ST-07 서류 체크: 고른 유형(docType), 체크한 서류(checks, { 유형: { 서류 id: true } })
// 공통 서류도 유형마다 따로 체크함 (유형 칩을 옮기면 그 유형에서 체크한 것만 보임, 2026-12-01 테스트 피드백)
// 저장 위치: persist + localStorage (개인정보 아님, 서버로 안 보냄). 쓰는 곳: DocChecklist, 도우미 준비율(HelperLinks)
// 브라우저 저장소는 누구나 고칠 수 있으므로 불러올 때 정해진 유형, 있는 서류 id만 남긴다.
const useDocStore = create(
  persist(
    (set) => ({
      docType: DOC_TYPE_DEFAULT,
      checks: {},

      // 지금 유형의 서류 하나 체크, 해제
      toggle: (id) =>
        set((state) => {
          const type = getSafeDocType(state.docType)
          const next = { ...state.checks[type] }
          if (next[id]) delete next[id]
          else next[id] = true
          return { checks: { ...state.checks, [type]: next } }
        }),

      // 유형 바꾸기 (정해진 목록이 아니면 기본값). 체크는 유형별로 따로 남음
      setType: (type) => set({ docType: getSafeDocType(type) }),

      // 체크 모두 지우기 (유형은 그대로)
      reset: () => set({ checks: {} }),
    }),
    {
      name: 'chorong-doc',
      merge: (persisted, current) => {
        const docType = getSafeDocType(persisted?.docType)
        return { ...current, docType, checks: sanitizeDocChecks(persisted?.checks, docType) }
      },
    },
  ),
)

export default useDocStore
