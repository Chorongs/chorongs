import { Link } from 'react-router-dom'
import styled, { css } from 'styled-components'
import { getMyMenuPath } from '../../constants/menu'
import useAuthStore from '../../store/useAuthStore'
import useMyStore from '../../store/useMyStore'
import { CountBadge } from '../../styles/common'
import requireLogin, { LIKE_LOGIN_TEXT } from '../../utils/requireLogin'
import Icon from '../ui/Icon'

// LY-07 찜 바로가기: 하트 + 개수 딱지 (useMyStore likedIds 개수)
// 회원: /my/liked 이동 / 비회원: 로그인 안내 창 (로그인, 가입 뒤 /my/liked로), 개수 숨김
const LIKED_PATH = getMyMenuPath('liked')

const boxStyle = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--ink-2);
  cursor: pointer;
  transition: background var(--t-fast);
  &:hover {
    background: var(--mist);
    color: var(--ink);
  }
`

const LinkBox = styled(Link)`
  ${boxStyle}
`

const ButtonBox = styled.button.attrs({ type: 'button' })`
  ${boxStyle}
`

// 하트 오른쪽 위에 얹는 개수 딱지 (모양은 공통 CountBadge)
const Badge = styled(CountBadge)`
  position: absolute;
  top: 2px;
  right: 0;
`

function LikeLink() {
  const status = useAuthStore((state) => state.status)
  const likedCount = useMyStore((state) => state.likedIds.length)

  if (status === 'member') {
    return (
      <LinkBox to={LIKED_PATH} aria-label={`찜한 대출 ${likedCount}개`}>
        <Icon name="heart" />
        {likedCount > 0 && <Badge aria-hidden="true">{likedCount}</Badge>}
      </LinkBox>
    )
  }

  return (
    // data-leave-to: 대출 비교 중이면 로그인 안내 창보다 벗어나기 확인 창을 먼저 (Layout, 로그인 뒤 LIKED_PATH로 가므로)
    // data-leave-later: [예]여도 담은 상품을 바로 비우지 않음 (안내 창에서 [취소]하면 그대로 남김)
    <ButtonBox
      aria-label="찜한 대출"
      data-leave-to={LIKED_PATH}
      data-leave-later
      onClick={() => requireLogin(() => {}, LIKE_LOGIN_TEXT, LIKED_PATH)}
    >
      <Icon name="heart" />
    </ButtonBox>
  )
}

export default LikeLink
