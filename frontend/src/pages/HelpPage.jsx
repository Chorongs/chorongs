import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import styled from 'styled-components'
import PageHeader from '../components/common/PageHeader'
import Icon from '../components/ui/Icon'
import { HELP_MENU } from '../constants/menu'

// HP-01 도움말 화면 (SCR-11~15): 제목 + 왼쪽 메뉴 5개 + 내용(Outlet)
// /help → /help/faq 이동은 App.jsx. 메뉴 내용은 constants/menu.js의 HELP_MENU (상단 메뉴와 같은 목록)
// 내용은 App.jsx의 하위 Route가 정한다.
// 왼쪽 메뉴 순서 (시안 왼쪽 메뉴: 질문, 용어, 서류, 불법 금융 대응, TIP). 이름과 아이콘은 HELP_MENU에서 가져옴
const SIDE_ORDER = ['/help/faq', '/help/terms', '/help/docs', '/help/illegal', '/help/tips']
const SIDE_MENU = SIDE_ORDER.map((to) => HELP_MENU.find((item) => item.to === to)).filter(Boolean)

const Grid = styled.div`
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 40px;
  align-items: start;
  @media (max-width: 1100px) {
    grid-template-columns: 200px minmax(0, 1fr);
    gap: 28px;
  }
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 20px;
  }
`

// 왼쪽 메뉴: 연회색 판 (모바일은 가로로 넘기는 알약 줄)
const SideNav = styled.nav`
  position: sticky;
  top: calc(68px + 24px);
  padding: 22px 14px 14px;
  border-radius: var(--r-lg);
  background: var(--mist);
  @media (max-width: 899px) {
    position: static;
    display: flex;
    gap: 8px;
    margin: 0 -16px;
    padding: 0 16px 2px;
    overflow-x: auto;
    border-radius: 0;
    background: transparent;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
  }
`

const NavHead = styled.div`
  margin-bottom: 8px;
  padding: 0 10px 14px;
  border-bottom: 1px solid var(--line);
  small {
    display: block;
    color: var(--brand-text);
    font-size: var(--fs-xs);
    font-weight: 700;
    line-height: 1.45;
  }
  b {
    display: block;
    margin-top: 4px;
    font-size: var(--fs-h4);
    font-weight: 800;
  }
  @media (max-width: 899px) {
    display: none;
  }
`

const NavItem = styled(NavLink)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border-radius: var(--r-sm);
  color: var(--ink-2);
  font-size: var(--fs-base);
  font-weight: 700;
  transition: background var(--t-fast);
  & > span:last-child {
    display: flex;
    color: var(--muted);
  }
  &:hover {
    background: var(--mist-2);
  }
  &[aria-current='page'] {
    background: var(--brand-strong);
    color: var(--on-brand);
    & > span:last-child {
      color: var(--on-brand);
    }
  }
  @media (max-width: 899px) {
    flex: none;
    padding: 10px 15px;
    border-radius: var(--r-pill);
    background: var(--mist);
    font-size: var(--fs-md);
    white-space: nowrap;
    & > span:last-child {
      display: none;
    }
  }
`

const Content = styled.div`
  min-width: 0;
`

function HelpPage() {
  const { pathname } = useLocation()
  const current = HELP_MENU.find((item) => pathname.startsWith(item.to))
  const navRef = useRef(null)

  // 모바일의 가로 알약 줄: 지금 화면의 칸이 가운데에 오게 옆으로 옮김 (PC는 가로로 넘치지 않아 그대로)
  // scrollIntoView는 화면이 위아래로도 움직일 수 있어 줄의 scrollLeft만 바꿈
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('[aria-current="page"]')
    if (!active) return
    const navBox = nav.getBoundingClientRect()
    const activeBox = active.getBoundingClientRect()
    nav.scrollLeft += activeBox.left - navBox.left - (navBox.width - activeBox.width) / 2
  }, [pathname])

  return (
    <>
      <PageHeader
        crumbs={current ? ['도움말', current.label] : ['도움말']}
        title="도움말"
        description="대출이 처음이라면 여기서부터 보세요. 용어, 서류, 불법 금융 대응까지 모았어요."
      />
      <Grid>
        <SideNav ref={navRef} aria-label="도움말 메뉴">
          <NavHead>
            <small>
              대출이 처음이라면
              <br />
              여기서부터
            </small>
            <b>도움말</b>
          </NavHead>
          {SIDE_MENU.map((item) => (
            <NavItem key={item.to} to={item.to}>
              {item.label}
              <span>
                <Icon name="chevron_right" size={16} />
              </span>
            </NavItem>
          ))}
        </SideNav>
        <Content>
          <Outlet />
        </Content>
      </Grid>
    </>
  )
}

export default HelpPage
