import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// ST-05 화면 열림 상태 (메모리에 둠, helperClosed만 persist + localStorage)
// 지금은 UI-21 Toast(toast, showToast), LY-06, 14, 15(helperOpen, menuOpen), CM-07(sheetProductId, sheetFrom),
// LY-03, 05(recommendOpen, recommendSkipGate, openRecommend, closeRecommend)가 쓰는 값만 있음.
// loginDialogOpen, loginDialogText, openLoginDialog는 CM-17 작업에서 추가한다.

let toastSeq = 0

const useUiStore = create(
  persist(
    (set) => ({
      // 상시 도우미 열림 (LY-06, LY-09): 지금 실제로 보이는지. 화면 이동, 폭이 바뀔 때 HelperPanel이 맞춰 줌
      helperOpen: false,
      // 1180px 이상에서는 [도우미]로 닫으면 helperClosed를 true로 (다시 열면 false로) 바꿔 다른 화면, 다음 방문에도 기억함
      // 1180px 미만(옆 패널, 아래 창)에서 열고 닫은 것은 기억하지 않음
      toggleHelper: () =>
        set((state) => {
          const next = !state.helperOpen
          const isWide = window.matchMedia('(min-width: 1180px)').matches
          return isWide ? { helperOpen: next, helperClosed: !next } : { helperOpen: next }
        }),

      // 1180px 이상에서 도우미를 닫아 둔 상태 (다른 화면, 다음 방문에도 유지하려고 localStorage에 저장)
      helperClosed: false,

      // 모바일 전체 메뉴 열림 (LY-14, 15)
      menuOpen: false,
      openMenu: () => set({ menuOpen: true }),
      closeMenu: () => set({ menuOpen: false }),

      // 상품 상세 창 (CM-07): 열린 상품 번호 / 어디서 열었는지 (추천에서 열면 'recommend', 랭킹에서 열면 'ranking', 아니면 null)
      sheetProductId: null,
      sheetFrom: null,
      openProduct: (id, from = null) => set({ sheetProductId: id, sheetFrom: from }),
      closeProduct: () => set({ sheetProductId: null, sheetFrom: null }),

      // 맞춤 추천 창 (LY-03, 05): skipGate가 true면 '잠깐' 창을 건너뛰고 1단계부터
      recommendOpen: false,
      recommendSkipGate: false,
      openRecommend: (skipGate = false) => set({ recommendOpen: true, recommendSkipGate: skipGate }),
      closeRecommend: () => set({ recommendOpen: false, recommendSkipGate: false }),

      // 로그인 안내 창 (CM-17): 상황 글과 함께 엶 (requireLogin, 401). 닫을 때는 쓰는 쪽에서 setState({ loginDialogOpen: false })
      loginDialogOpen: false,
      loginDialogText: '',
      openLoginDialog: (text) => set({ loginDialogOpen: true, loginDialogText: text }),

      // 로그아웃 창 (LY-08 계정 메뉴, MY-02 한눈에 보기가 같이 씀): 열면 '로그아웃할까요?' 확인부터. Layout이 한 번만 그림 (UI-15)
      logoutOpen: false,
      openLogout: () => set({ logoutOpen: true }),
      closeLogout: () => set({ logoutOpen: false }),

      // 관리자 로그아웃 창 (LY-08 계정 메뉴의 관리자 메뉴, AD-03 [로그아웃]이 같이 씀): '관리자에서 로그아웃할까요?' 확인부터. Layout이 한 번만 그림
      adminLogoutOpen: false,
      openAdminLogout: () => set({ adminLogoutOpen: true }),
      closeAdminLogout: () => set({ adminLogoutOpen: false }),

      // 대출 비교를 벗어나기 전 확인 창: 가려던 주소 (null이면 닫힘), 그 화면에 넘길 값, 눌렀던 링크나 버튼. Layout이 그림 (CHORONG-82, 명세서 ST-05에 없는 값)
      compareLeaveTo: null,
      compareLeaveState: null,
      compareLeaveElement: null,
      openCompareLeave: (to, state = null, element = null) =>
        set({ compareLeaveTo: to, compareLeaveState: state, compareLeaveElement: element }),
      closeCompareLeave: () => set({ compareLeaveTo: null, compareLeaveState: null, compareLeaveElement: null }),

      // 알림: { id, message } / 같은 글이 다시 와도 id가 달라 시간을 다시 셈
      toast: null,
      showToast: (message) => {
        toastSeq += 1
        set({ toast: { id: toastSeq, message } })
      },
    }),
    {
      name: 'chorong-ui',
      partialize: (state) => ({ helperClosed: state.helperClosed }),
    },
  ),
)

export default useUiStore
