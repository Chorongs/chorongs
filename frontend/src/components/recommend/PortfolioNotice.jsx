import { useEffect, useState } from 'react'
import styled from 'styled-components'
import noticeImage from '../../assets/images/portfolio_notice.png'
import { Button } from '../../styles/common'
import { lockScroll, unlockScroll } from '../../utils/scrollLock'
import Checkbox from '../ui/Checkbox'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'

const KH_URL = 'https://kh-academy.co.kr'
const GITHUB_URL = 'https://github.com/Chorongs/chorongs'

// 하루 동안 보지 않기: 다시 띄울 시각(밀리초)을 브라우저(localStorage)에 저장
const HIDE_UNTIL_KEY = 'portfolioNoticeHideUntil'
const HIDE_MS = 24 * 60 * 60 * 1000
// 한 번 닫으면 같은 탭에서는 새로고침해도 다시 띄우지 않음 (브라우저 탭을 닫았다가 새로 열면 다시 띄움, sessionStorage)
const CLOSED_KEY = 'portfolioNoticeClosed'

// 브라우저가 저장소를 막아(쿠키 차단) 읽기 오류가 나면 그냥 띄움
const shouldShow = () => {
  try {
    return sessionStorage.getItem(CLOSED_KEY) === null && !(Number(localStorage.getItem(HIDE_UNTIL_KEY)) > Date.now())
  } catch {
    return true
  }
}

// 그림이 화면보다 길면 그림 칸 안에서만 스크롤 (링크와 [확인]은 늘 보이게, 글씨가 작아지지 않게 그림은 줄이지 않음)
// 뺀 높이: 창 위아래 여백 + 닫기 줄 + 링크 줄 + 아래 줄
// 데스크톱: 창 바깥 여백 48 포함, 링크 한 줄 / 모바일: 창 최대 높이 90vh 기준, 링크가 두 줄로 내려감
const ImageBox = styled.div`
  max-height: calc(100vh - 280px);
  min-height: 160px;
  overflow-y: auto;
  border-radius: var(--r-sm);
  /* 사이트 규칙: 스크롤바 자리는 늘 비워 두고(그림 폭이 바뀌지 않게), 막대는 스크롤이 필요할 때만 얇게, 화살표 없음 (Modal 창 막대 모양) */
  scrollbar-gutter: stable;
  &::-webkit-scrollbar {
    width: 14px;
  }
  &::-webkit-scrollbar-track {
    background: transparent;
  }
  &::-webkit-scrollbar-thumb {
    border: 5px solid transparent;
    border-radius: 999px;
    background: var(--line-2);
    background-clip: padding-box;
  }
  &::-webkit-scrollbar-thumb:hover {
    background-color: var(--muted);
  }
  &::-webkit-scrollbar-button {
    display: none;
  }
  @supports not selector(::-webkit-scrollbar) {
    scrollbar-width: thin;
    scrollbar-color: var(--line-2) transparent;
  }
  @media (max-width: 899px) {
    max-height: calc(90vh - 264px - env(safe-area-inset-bottom));
  }
`

const Image = styled.img`
  display: block;
  width: 100%;
  height: auto;
`

// 링크 두 개는 같은 폭으로 한 줄, 모바일은 한 줄에 하나씩
const Links = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 16px;
  @media (max-width: 899px) {
    grid-template-columns: 1fr;
  }
`

const Bottom = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 20px;
`

/*
    메인 화면에 처음 들어오면 띄우는 포트폴리오 프로젝트 안내 창
    - 안내 그림 + 사이트 링크 2개(새 탭) + [하루 동안 보지 않기] 체크 + [확인]
    - [확인], 닫기(X), Esc, 바깥 누르기 모두 같은 닫기: 체크했으면 24시간 동안 안 띄움
*/
function PortfolioNotice() {
  const [isOpen, setIsOpen] = useState(shouldShow)
  const [isHideChecked, setIsHideChecked] = useState(false)

  // 열려 있는 동안 뒤 화면 스크롤 잠금
  useEffect(() => {
    if (!isOpen) return undefined
    lockScroll()
    return unlockScroll
  }, [isOpen])

  // 저장하지 못해도(쿠키 차단) 창은 닫음
  const handleClose = () => {
    try {
      if (isHideChecked) localStorage.setItem(HIDE_UNTIL_KEY, String(Date.now() + HIDE_MS))
      sessionStorage.setItem(CLOSED_KEY, 'true')
    } catch {
      // 다음에 들어오면 다시 뜸
    }
    setIsOpen(false)
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} label="포트폴리오 프로젝트 안내" width={740}>
      <ImageBox>
        <Image
          src={noticeImage}
          alt="포트폴리오 프로젝트 안내. KH정보교육원 소속 팀 초롱이가 만든 포트폴리오 프로젝트예요. 실제 금융 서비스가 아니라서 대출 신청, 계약은 진행되지 않아요. 실제 개인정보와 금융정보는 입력하지 마세요."
        />
      </ImageBox>
      <Links>
        <Button as="a" href={KH_URL} target="_blank" rel="noopener noreferrer" $variant="outline" $size="sm">
          KH정보교육원 홈페이지 바로가기
          <Icon name="arrow" size={13} />
        </Button>
        <Button as="a" href={GITHUB_URL} target="_blank" rel="noopener noreferrer" $variant="outline" $size="sm">
          GitHub 저장소 보기
          <Icon name="arrow" size={13} />
        </Button>
      </Links>
      <Bottom>
        <Checkbox checked={isHideChecked} onChange={setIsHideChecked} label="하루 동안 보지 않기" />
        <Button onClick={handleClose}>확인</Button>
      </Bottom>
    </Modal>
  )
}

export default PortfolioNotice
