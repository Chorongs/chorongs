import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DOC_TYPE_DEFAULT, DOC_TYPES, getDocList, getSafeDocType } from '../constants/docs'

// ST-07 서류 체크: 고른 유형(docType), 체크한 서류(checks, { 서류 id: true })
// 저장 위치: persist + localStorage (개인정보 아님, 서버로 안 보냄). 쓰는 곳: DocChecklist, 도우미 준비율(HelperLinks)
// 브라우저 저장소는 누구나 고칠 수 있으므로 불러올 때 정해진 유형, 있는 서류 id만 남긴다.

// 저장된 체크에서 지금 있는 서류 id인 것만 true로 남김 (어떤 유형의 서류든 하나라도 있는 id)
const KNOWN_IDS = new Set(DOC_TYPES.flatMap((type) => getDocList(type).map((doc) => doc.id)))

function sanitizeChecks(checks) {
  if (!checks || typeof checks !== 'object') return {}
  return Object.fromEntries(
    Object.keys(checks)
      .filter((id) => KNOWN_IDS.has(id) && checks[id] === true)
      .map((id) => [id, true]),
  )
}

const useDocStore = create(
  persist(
    (set) => ({
      docType: DOC_TYPE_DEFAULT,
      checks: {},

      // 서류 하나 체크, 해제
      toggle: (id) =>
        set((state) => {
          const next = { ...state.checks }
          if (next[id]) delete next[id]
          else next[id] = true
          return { checks: next }
        }),

      // 유형 바꾸기 (정해진 목록이 아니면 기본값). 체크는 서류 id별로 따로 남음
      setType: (type) => set({ docType: getSafeDocType(type) }),

      // 체크 모두 지우기 (유형은 그대로)
      reset: () => set({ checks: {} }),
    }),
    {
      name: 'chorong-doc',
      merge: (persisted, current) => ({
        ...current,
        docType: getSafeDocType(persisted?.docType),
        checks: sanitizeChecks(persisted?.checks),
      }),
    },
  ),
)

export default useDocStore
