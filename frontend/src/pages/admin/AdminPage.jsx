import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import AdminAccounts from '../../components/admin/AdminAccounts'
import AdminActivityLog from '../../components/admin/AdminActivityLog'
import AdminMyAccount from '../../components/admin/AdminMyAccount'
import AutoClosedList from '../../components/admin/AutoClosedList'
import ImportDiff from '../../components/admin/ImportDiff'
import ImportPanel from '../../components/admin/ImportPanel'
import PublishHistory from '../../components/admin/PublishHistory'
import ReportedList from '../../components/admin/ReportedList'
import SideNavLayout from '../../components/layout/SideNavLayout'
import Icon from '../../components/ui/Icon'
import { ADMIN_ROLE_LABEL } from '../../constants/options'
import useAdminStore from '../../store/useAdminStore'
import { Button, Tag } from '../../styles/common'
import { formatTime } from '../../utils/format'

// AD-03 관리자 화면 (/admin, /admin/:section, SCR-22, RequireAdmin 안): 관리자 배지, 이름, 역할, 끝나는 시각 ('14:32까지'), 로그아웃 / 왼쪽 메뉴 8개 (4묶음) / 고른 항목 하나
// 항목은 MyPage(MY-01)처럼 useParams로 고른다 (Outlet 대신. 현황(API-31) 다시 불러오기 함수를 자식에 props로 넘기기 위해)
// 로그아웃 → API-30 DELETE → /admin/login / 끝나는 시각이 되면 바로 guest로 → RequireAdmin이 /admin/login (서버 401 기다리지 않음)
//   끝나기 10분 전부터 머리말 아래 띠 '10분 안에 자동으로 로그아웃돼요', 끝나면 로그인 화면에 알림창 (useAdminStore expire)
// 관리자 계정, 활동 기록 메뉴는 승인권자에게만 보임 (화면 숨김용, 권한 확인은 서버)
// 메뉴 옆 개수는 현황(API-31 CatalogResponseDTO): autoClosedUncheckedCount, reportedProductCount, pendingAdminCount (관리자는 null → 안 보임)
// 'reported' 항목은 신고 상품 관리 ReportedList (AD-07)
// TODO(AD-08 2차, CHORONG-55 Tong B): 질문 남기기 관리가 올라오면 'questions' 항목에 연결. 그 전에는 '아직 준비 중인 메뉴예요'
const MENU_GROUPS = [
  {
    title: '상품 데이터',
    items: [
      { key: null, label: '상품 업데이트' },
      { key: 'auto-closed', label: '자동 판매 종료 확인', countKey: 'autoClosedUncheckedCount', countLabel: '확인 전' },
      { key: 'history', label: '반영 이력' },
    ],
  },
  {
    title: '회원 신고',
    items: [{ key: 'reported', label: '신고 상품 관리', countKey: 'reportedProductCount', countLabel: '처리 대기 상품' }],
  },
  { title: '고객 문의', items: [{ key: 'questions', label: '질문 남기기 관리' }] },
  {
    title: '계정',
    items: [
      { key: 'admins', label: '관리자 계정', countKey: 'pendingAdminCount', countLabel: '승인 대기', isApproverOnly: true },
      { key: 'activities', label: '활동 기록', isApproverOnly: true },
      { key: 'me', label: '내 계정' },
    ],
  },
]

const SECTIONS = MENU_GROUPS.flatMap((group) => group.items)

const Head = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px 20px;
  margin-bottom: 28px;
`

// 관리자 배지: 검은 바탕 작은 딱지
const Badge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  margin-bottom: 12px;
  padding: 0 10px;
  border-radius: var(--r-xs);
  background: var(--ink);
  color: var(--paper);
  font-size: var(--fs-xs);
  font-weight: 800;
`

const Title = styled.h1`
  font-size: var(--fs-h1);
  font-weight: 800;
`

const Desc = styled.p`
  margin-top: 8px;
  color: var(--cocoa);
  font-size: var(--fs-lg);
`

// 누가 로그인했는지: 동그란 아바타 + 이름, 역할 딱지 + 이메일 · 끝나는 시각
const Who = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 6px;
  @media (max-width: 899px) {
    width: 100%;
  }
`

const Avatar = styled.span`
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--paper);
`

const WhoText = styled.div`
  min-width: 0;
  b {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-base);
    font-weight: 800;
    line-height: 1.3;
  }
  small {
    display: block;
    color: var(--cocoa);
    font-size: var(--fs-xs);
    overflow-wrap: anywhere;
  }
  small b {
    display: inline;
    color: var(--ink);
    font-family: var(--f-num);
    font-size: inherit;
    font-weight: 700;
  }
`

// 관리자 목록 안 빈 상태, 안내: 테두리 없는 작은 글씨 (fe_design 빈 상태)
const Status = styled.p`
  padding: 36px 20px;
  border-bottom: 1px solid var(--line);
  color: var(--cocoa);
  font-size: var(--fs-md);
  text-align: center;
`

// 끝나기 전 안내 띠: 연한 노란 바탕
const SoonBand = styled.p`
  margin: -12px 0 28px;
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--warn-soft);
  color: var(--ink);
  font-size: var(--fs-md);
  font-weight: 700;
`

const SOON_MS = 10 * 60 * 1000 // 끝나기 10분 전부터 띠
const EXPIRED_TEXT = '2시간이 지나 자동으로 로그아웃했어요'

// 'yyyy-MM-dd HH:mm' → 밀리초 (브라우저마다 공백 구분을 다르게 읽어 T로 바꿔 읽음). 못 읽으면 NaN
function parseExpiresAt(expiresAt) {
  return expiresAt ? Date.parse(String(expiresAt).replace(' ', 'T')) : NaN
}

function AdminPage() {
  const admin = useAdminStore((state) => state.admin)
  const expiresAt = useAdminStore((state) => state.expiresAt)
  const signOut = useAdminStore((state) => state.signOut)
  const expire = useAdminStore((state) => state.expire)
  const { section } = useParams()
  const navigate = useNavigate()
  // 현황 (API-31): status loading / error / done. attempt가 바뀌면 다시 불러옴
  const [catalog, setCatalog] = useState({ status: 'loading', data: null })
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  // ①이 넘긴 반영 전 작업 (API-33, jobStatus DONE) → ②에 보여 줌. 갱신을 시작하면 비움
  // isImportScroll: 갱신이 끝나 넘겼을 때만 ②로 스크롤 (화면을 열 때 이어서 보여 줄 때는 안 함)
  const [importJob, setImportJob] = useState(null)
  const [isImportScroll, setIsImportScroll] = useState(false)
  const [isEndingSoon, setIsEndingSoon] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getCatalog()
      .then((data) => {
        if (!isCancelled) setCatalog({ status: 'done', data })
      })
      .catch((error) => {
        if (!isCancelled && error.response?.status !== 401) setCatalog({ status: 'error', data: null })
      })
    return () => {
      isCancelled = true
    }
  }, [catalogAttempt, section])

  const reloadCatalog = useCallback(() => setCatalogAttempt((count) => count + 1), [])

  const handleImportDone = useCallback((job, shouldScroll) => {
    setImportJob(job)
    setIsImportScroll(shouldScroll)
  }, [])

  // 1초마다 확인: 끝나기 10분 전부터 띠, 끝나는 시각이 되면 바로 로그아웃 상태로 + 로그인 화면 알림창
  useEffect(() => {
    const expireMs = parseExpiresAt(expiresAt)
    if (Number.isNaN(expireMs)) return undefined
    const timer = setInterval(() => {
      const left = expireMs - Date.now()
      setIsEndingSoon(left <= SOON_MS)
      if (left > 0) return
      clearInterval(timer)
      expire(EXPIRED_TEXT)
    }, 1000)
    return () => clearInterval(timer)
  }, [expiresAt, expire])

  const isApprover = admin?.adminRole === 'APPROVER'
  const current = SECTIONS.find((item) => item.key === (section ?? null))
  if (!current) return <Navigate to="/admin" replace />

  const handleSignOut = async () => {
    setIsSigningOut(true)
    await signOut()
    navigate('/admin/login', { replace: true })
  }

  // 반영 뒤: 현황 다시 + 남은 항목이 있는 작업이면 ②를 그 작업으로 바꿔 이어서 반영 (같은 작업이라 ②는 다시 그리지 않음)
  const handlePublished = (nextJob) => {
    reloadCatalog()
    if (nextJob) setImportJob(nextJob)
  }

  // 옆 메뉴: 승인권자 전용 메뉴는 승인권자에게만, 개수는 현황(API-31)
  const menuGroups = MENU_GROUPS.map((group) => ({
    title: group.title,
    items: group.items
      .filter((item) => !item.isApproverOnly || isApprover)
      .map((item) => ({
        to: item.key ? `/admin/${item.key}` : '/admin',
        label: item.label,
        end: item.key === null,
        count: item.countKey ? catalog.data?.[item.countKey] : null,
        countLabel: item.countLabel,
      })),
  }))

  let content
  if (current.key === null) {
    content = (
      <>
        <ImportPanel
          catalog={catalog.data}
          catalogStatus={catalog.status}
          onReloadCatalog={reloadCatalog}
          onDone={handleImportDone}
        />
        <ImportDiff key={importJob?.jobId ?? 'none'} job={importJob} shouldScroll={isImportScroll} onPublished={handlePublished} />
      </>
    )
  } else if (current.key === 'auto-closed') {
    content = <AutoClosedList onChanged={reloadCatalog} />
  } else if (current.key === 'history') {
    content = <PublishHistory onChanged={reloadCatalog} />
  } else if (current.key === 'reported') {
    content = <ReportedList onChanged={reloadCatalog} />
  } else if (current.key === 'admins') {
    content = isApprover ? <AdminAccounts onChanged={reloadCatalog} /> : <Status>승인권자만 쓸 수 있는 메뉴예요</Status>
  } else if (current.key === 'activities') {
    content = isApprover ? <AdminActivityLog /> : <Status>승인권자만 쓸 수 있는 메뉴예요</Status>
  } else if (current.key === 'me') {
    content = <AdminMyAccount />
  } else {
    content = <Status>아직 준비 중인 메뉴예요</Status>
  }

  return (
    <>
      <Head>
        <div>
          <Badge>
            <Icon name="shield" size={13} />
            관리자
          </Badge>
          <Title>캐링 관리자</Title>
          <Desc>상품 데이터와 신고, 관리자 계정을 관리해요.</Desc>
        </div>
        <Who>
          <Avatar aria-hidden="true">
            <Icon name="shield" size={16} />
          </Avatar>
          <WhoText>
            <b>
              {admin?.adminName ?? '-'}
              <Tag $variant={isApprover ? 'acc' : 'default'}>{ADMIN_ROLE_LABEL[admin?.adminRole] ?? admin?.adminRole ?? '-'}</Tag>
            </b>
            <small>
              {admin?.adminEmail ?? '-'} · <b>{formatTime(expiresAt)}까지</b> (2시간 고정)
            </small>
          </WhoText>
          <Button $size="sm" $variant="outline" onClick={handleSignOut} disabled={isSigningOut}>
            로그아웃
          </Button>
        </Who>
      </Head>
      {isEndingSoon && (
        <SoonBand role="status">
          {formatTime(expiresAt)}에 자동으로 로그아웃돼요 (10분 안). 쓰던 메모나 처리 중인 일을 마무리해 주세요
        </SoonBand>
      )}
      <SideNavLayout label="관리자 메뉴" groups={menuGroups} activeTone="ink">
        {content}
      </SideNavLayout>
    </>
  )
}

export default AdminPage
