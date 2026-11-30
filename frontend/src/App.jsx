import { Navigate, Route, Routes } from 'react-router-dom'
import { PREPARING_TEXT } from './api/axiosInstance'
import Layout from './components/layout/Layout'
import ChangeCalculator from './components/calculator/ChangeCalculator'
import DsrCalculator from './components/calculator/DsrCalculator'
import HomeLimitCalculator from './components/calculator/HomeLimitCalculator'
import ReverseCalculator from './components/calculator/ReverseCalculator'
import LoanCalculator from './components/calculator/LoanCalculator'
import CreditCheck from './components/credit/CreditCheck'
import DocChecklist from './components/help/DocChecklist'
import IllegalGuide from './components/help/IllegalGuide'
import DetailSearch from './components/search/DetailSearch'
import SimpleSearch from './components/search/SimpleSearch'
import CalculatorPage from './pages/CalculatorPage'
import ComparePage from './pages/ComparePage'
import DiagnosisPage from './pages/DiagnosisPage'
import HelpPage from './pages/HelpPage'
import LoginPage from './pages/LoginPage'
import MyPage from './pages/MyPage'
import NotFoundPage from './pages/NotFoundPage'
import OAuthCallbackPage from './pages/OAuthCallbackPage'
import HomePage from './pages/HomePage'
import RankingPage from './pages/RankingPage'
import RecommendPage from './pages/RecommendPage'
import SearchPage from './pages/SearchPage'
import RequireAdmin from './components/admin/RequireAdmin'
import AdminJoinPage from './pages/admin/AdminJoinPage'
import AdminLoginPage from './pages/admin/AdminLoginPage'
import AdminPage from './pages/admin/AdminPage'
import { EmptyBox } from './styles/common'

// LY-01 주소 규칙표: Routes > Route element={<Layout />} > 하위 Route (주소 목록은 '화면 목록')
// TODO(LY-01, CHORONG-51 김진석, 59 조빌립): 아래 페이지들은 각 이슈에서 올라온 뒤 이 자리에 Route로 추가한다.
//   /diagnosis/habit DiagnosisPage(CHORONG-59),
//   (/login, /oauth/callback, /my, /my/:section 은 CHORONG-43에서 연결함)
// 관리자: /admin/login, /admin/join은 그대로, /admin, /admin/:section은 RequireAdmin으로 감싸 AdminPage에 연결 (화면 숨김용, 권한 확인은 서버)
function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/recommend" element={<RecommendPage />} />
        <Route path="/search" element={<SearchPage />}>
          <Route index element={<DetailSearch />} />
          <Route path="simple" element={<SimpleSearch />} />
        </Route>
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/ranking" element={<RankingPage />} />
        <Route path="/calc" element={<CalculatorPage />}>
          <Route index element={<LoanCalculator />} />
          <Route path="change" element={<ChangeCalculator />} />
          <Route path="dsr" element={<DsrCalculator />} />
          <Route path="home" element={<HomeLimitCalculator />} />
          <Route path="reverse" element={<ReverseCalculator />} />
        </Route>
        <Route path="/help" element={<HelpPage />}>
          <Route index element={<Navigate to="/help/faq" replace />} />
          {/* TODO(HP-02~04, 08, API-10~12, 40, 42, 43, CHORONG-62 장재영, CHORONG-63 김채희): faq FaqList, terms TermDictionary, tips FinanceTipList는 백엔드 도움말 API가 올라온 뒤 만들어 element를 연결한다. (그 전에는 '준비 중' 안내) */}
          <Route path="faq" element={<EmptyBox>{PREPARING_TEXT}</EmptyBox>} />
          <Route path="terms" element={<EmptyBox>{PREPARING_TEXT}</EmptyBox>} />
          <Route path="tips" element={<EmptyBox>{PREPARING_TEXT}</EmptyBox>} />
          <Route path="docs" element={<DocChecklist />} />
          <Route path="illegal" element={<IllegalGuide />} />
        </Route>
        <Route path="/diagnosis" element={<DiagnosisPage />}>
          <Route index element={<Navigate to="/diagnosis/credit" replace />} />
          <Route path="credit" element={<CreditCheck />} />
          {/* TODO(LY-01, CHORONG-59 조빌립): habit 하위 Route는 소비 습관 분석 화면이 올라온 뒤 추가한다. */}
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
        <Route path="/my" element={<MyPage />} />
        <Route path="/my/:section" element={<MyPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/join" element={<AdminJoinPage />} />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route
          path="/admin/:section"
          element={
            <RequireAdmin>
              <AdminPage />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}

export default App
