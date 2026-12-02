import { create } from 'zustand'
import * as adminApi from '../api/adminApi'
import useAuthStore from './useAuthStore'

// ST-06 관리자 인증 (저장 안 함: 로그인은 서버 세션 쿠키, E14. 토큰 원문은 스토어에도 두지 않음)
// admin: AdminResponseDTO 그대로 (adminId, adminName, adminEmail, adminRole APPROVER 승인권자 / MANAGER 관리자)
// status: checking 확인 중 / guest 인증 안 됨 / tokenSent 토큰 메일 보냄 (로그인 화면) / authed 인증됨
// expiresAt: 만료 시각 'yyyy-MM-dd HH:mm' (로그인 + 2시간 고정, 서버가 준 값 그대로)
// logoutNotice: 저절로 로그아웃된 이유 (2시간 지남, 권한 없어짐). 관리자 로그인 화면이 [확인]을 누를 때까지 알림창으로 보여 주고 비움
// 역할은 메뉴 숨김용, 권한 확인은 서버 (AdminInterceptor)
// 앱 시작 때 main.jsx가 check()를 1회 불러 회원 쪽 화면도 관리자 로그인 중인지 앎 → 회원 로그인 진입을 막고 아래 문구로 알림 (SCR-16 비고)
export const ADMIN_LOGGED_IN_TEXT = '관리자로 로그인 중이라 회원 로그인은 할 수 없어요. 관리자에서 로그아웃한 뒤 이용해 주세요'

const useAdminStore = create((set) => ({
  admin: null,
  status: 'checking',
  expiresAt: null,
  logoutNotice: null,

  // 저절로 로그아웃: guest로 바꾸고 이유를 남김 (2시간 지남은 AdminPage, 서버 401은 axiosInstance)
  expire: (notice) => set({ admin: null, status: 'guest', expiresAt: null, logoutNotice: notice }),

  clearLogoutNotice: () => set({ logoutNotice: null }),

  // API-30 세션 확인: 성공 → authed / 실패(401 등) → guest
  check: async () => {
    set({ status: 'checking' })
    try {
      const admin = await adminApi.getAdminSession()
      set({ admin, status: 'authed', expiresAt: admin?.expiresAt ?? null })
    } catch {
      set({ admin: null, status: 'guest', expiresAt: null })
    }
  },

  // API-29 ① 토큰 요청: 204일 때만 tokenSent (실패는 부르는 쪽이 응답 코드별로 안내)
  requestToken: async (email) => {
    await adminApi.postAdminToken(email)
    set({ status: 'tokenSent' })
  },

  // API-29 ② 토큰 로그인 → authed. 관리자로 로그인하면 같은 브라우저의 회원 로그인은 풀림 (한 번에 한 역할, AD-01 비고)
  signIn: async (email, token) => {
    const admin = await adminApi.postAdminLogin(email, token)
    set({ admin, status: 'authed', expiresAt: admin?.expiresAt ?? null })
    useAuthStore.setState({ user: null, status: 'guest' })
  },

  // API-30 DELETE 로그아웃. 서버가 실패해도 화면 쪽은 guest로
  signOut: async () => {
    try {
      await adminApi.deleteAdminSession()
    } catch {
      // 실패해도 아래에서 비움
    }
    set({ admin: null, status: 'guest', expiresAt: null })
  },
}))

export default useAdminStore
