import { useEffect } from 'react'
import { NavLink } from 'react-router-dom'
import styled from 'styled-components'
import logoImg from '../../assets/images/logo_main.png'
import { LOGIN_TYPE_LABEL } from '../../constants/options'
import { FULL_MENU, RESULT_MENU_LABEL } from '../../constants/menu'
import useAdminStore from '../../store/useAdminStore'
import useAuthStore from '../../store/useAuthStore'
import { useRecommendStore } from '../../store/useRecommendStore'
import useUiStore from '../../store/useUiStore'
import { IconButton } from '../../styles/common'
import { labelOf } from '../../utils/format'
import { lockScroll, unlockScroll } from '../../utils/scrollLock'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'

// LY-15 모바일 전체 메뉴: Modal 부품 사용 (Esc → 닫힘). 시안처럼 화면 가득, 위에 로고 + 닫기
// 링크를 누르면 닫히고, 열려 있는 동안 뒤 화면 스크롤을 잠금
// 캐링 추천은 LY-05와 같음 (추천받기 전이면 추천 창 열고 메뉴 닫기, 받은 뒤면 /recommend 이동)
// hasResult: useRecommendStore의 result 유무 (받은 뒤에는 메뉴 이름이 '추천 결과')
// 맨 위 계정 줄 (useAuthStore) / 관리자로 로그인 중이면 '관리자 {이름}님' → /admin (LY-08 관리자 계정 메뉴와 같음)
//   회원: '{닉네임}님' + '{카카오 또는 네이버} 로그인' → /my / 비회원: '카카오, 네이버로 로그인' + '찜과 기록은 회원만 저장돼요' → /login
const Top = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 48px;
  margin-bottom: 12px;
`

const LogoImage = styled.img`
  display: block;
  height: 28px;
`

const Account = styled(NavLink)`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 16px 18px;
  border-radius: var(--r-md);
  background: var(--mist);
  b {
    color: var(--ink);
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  span {
    color: var(--cocoa);
    font-size: var(--fs-sm);
  }
`

const Group = styled.section`
  padding: 18px 4px 8px;
  border-bottom: 1px solid var(--line);
  &:last-child {
    border-bottom: 0;
  }
`

const GroupTitle = styled.h2`
  margin-bottom: 6px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 800;
`

const MenuLink = styled(NavLink)`
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 0;
  color: var(--ink);
  font-size: var(--fs-lg);
  font-weight: 700;
  &.active {
    color: var(--brand-text);
  }
`

const MenuIcon = styled.span`
  display: inline-flex;
  color: var(--brand-text);
`

function MobileMenu() {
  const menuOpen = useUiStore((state) => state.menuOpen)
  const closeMenu = useUiStore((state) => state.closeMenu)
  const openRecommend = useUiStore((state) => state.openRecommend)
  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const admin = useAdminStore((state) => (state.status === 'authed' ? state.admin : null))
  const hasResult = useRecommendStore((state) => state.result !== null)

  const handleItemClick = (event, item) => {
    closeMenu()
    if (item.isRecommend && !hasResult) {
      event.preventDefault()
      openRecommend()
    }
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    lockScroll()
    return unlockScroll
  }, [menuOpen])

  return (
    <Modal isOpen={menuOpen} onClose={closeMenu} label="전체 메뉴" isFull showClose={false}>
      <Top>
        <LogoImage src={logoImg} alt="캐링" />
        <IconButton aria-label="전체 메뉴 닫기" onClick={closeMenu}>
          <Icon name="close" />
        </IconButton>
      </Top>
      {status === 'member' ? (
        <Account to="/my" onClick={closeMenu}>
          <b>{user.memberNickname}님</b>
          <span>{labelOf(LOGIN_TYPE_LABEL, user.loginType, '소셜')} 로그인</span>
        </Account>
      ) : admin ? (
        <Account to="/admin" onClick={closeMenu}>
          <b>관리자 {admin.adminName}님</b>
          <span>관리자로 로그인 중이에요. 누르면 관리자 페이지로 가요</span>
        </Account>
      ) : (
        <Account to="/login" onClick={closeMenu}>
          <b>카카오, 네이버로 로그인</b>
          <span>찜과 기록은 회원만 저장돼요</span>
        </Account>
      )}
      <nav aria-label="전체 메뉴">
        {FULL_MENU.map((group) => (
          <Group key={group.title}>
            <GroupTitle>{group.title}</GroupTitle>
            {group.items.map((item) => (
              <MenuLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={(event) => handleItemClick(event, item)}
              >
                <MenuIcon>
                  <Icon name={item.icon} />
                </MenuIcon>
                {item.isRecommend && hasResult ? RESULT_MENU_LABEL : item.label}
              </MenuLink>
            ))}
          </Group>
        ))}
      </nav>
    </Modal>
  )
}

export default MobileMenu
