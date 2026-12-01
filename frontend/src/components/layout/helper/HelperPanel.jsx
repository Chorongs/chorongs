import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import styled from 'styled-components'
import { getTerms } from '../../../api/helpApi'
import useUiStore from '../../../store/useUiStore'
import { Button, IconButton } from '../../../styles/common'
import Icon from '../../ui/Icon'
import HelperContextTerms from './HelperContextTerms'
import HelperLinks from './HelperLinks'
import HelperSearch from './HelperSearch'

// LY-09 상시 도우미: 모르는 용어 바로 찾기 (용어 검색 / 이 화면에서 자주 보는 말 / 바로가기 / 1332 안내)
// Layout 오른쪽 칸(#page-side) 안에서 한 번만 그린다. 열림은 useUiStore의 helperOpen (상단바 [도우미] 버튼 LY-06과 같이 씀)
//   1180px 이상: 오른쪽 고정 (폭 300) / 900~1179px: 오른쪽에서 밀려 나오는 패널 / 900px 미만: 아래에서 올라오는 창
//   웰컴(/), 도움말(/help/*), 로그인(/login), 관리자(/admin/*): 1180px 이상에서도 처음엔 접어 두고 [도우미]를 누르면 펼침
//   1180px 이상에서 [도우미]로 닫으면 닫은 상태를 기억 (useUiStore helperClosed, 다른 화면과 다음 방문에도 닫힘). 다시 열면 기억 지움
//   1180px 미만에서 열고 닫은 것은 기억하지 않음 (화면을 옮기면 닫힘)
// 열리면 검색칸에 커서 (1180px 미만. 1180px 이상은 화면을 옮길 때마다 커서를 빼앗지 않으려고 안 둠)
// 용어 목록(API-10)은 처음 열 때 한 번만 받음. 실패하면 '용어를 불러오지 못했어요' + [다시 시도] (E3)
const WIDE_QUERY = '(min-width: 1180px)'
const subscribeWide = (onChange) => {
  const media = window.matchMedia(WIDE_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}
const getIsWide = () => window.matchMedia(WIDE_QUERY).matches

// 넓은 화면에서도 처음엔 접어 두는 화면 (웰컴, 도움말, 로그인, 관리자)
const FOLDED_PATHS = ['/help', '/login', '/admin']
const isFoldedPath = (pathname) =>
  pathname === '/' || FOLDED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`))

// 뒤 어두운 막 (1180px 미만에서 열렸을 때만, z-index 75)
const Scrim = styled.div`
  position: fixed;
  inset: 0;
  z-index: 75;
  background: var(--scrim);
`

const Panel = styled.aside`
  display: flex;
  flex-direction: column;
  background: var(--mist);

  &[hidden] {
    display: none;
  }

  /* 스크롤바는 안쪽에 얇게, 화살표 없음 */
  &::-webkit-scrollbar {
    width: 14px;
    height: 14px;
  }
  &::-webkit-scrollbar-track {
    margin: 20px 0;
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

  /* 1180px 이상: 오른쪽 칸 안에 붙어 따라다님 */
  @media (min-width: 1180px) {
    position: sticky;
    top: calc(68px + 32px + env(safe-area-inset-top, 0px));
    max-height: calc(100vh - 68px - 56px);
    overflow: auto;
    padding: 22px 20px;
    border-radius: var(--r-lg);
  }

  /* 1180px 미만: 오른쪽에서 밀려 나오는 패널 */
  @media (max-width: 1179px) {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 80;
    width: min(360px, 92vw);
    overflow: auto;
    padding: calc(20px + env(safe-area-inset-top, 0px)) max(20px, env(safe-area-inset-right, 0px))
      calc(24px + env(safe-area-inset-bottom, 0px)) 20px;
    box-shadow: var(--shadow-pop);
    transform: ${({ $isOpen }) => ($isOpen ? 'none' : 'translateX(105%)')};
    visibility: ${({ $isOpen }) => ($isOpen ? 'visible' : 'hidden')};
    transition: transform 0.25s ease, visibility 0.25s;
  }

  /* 900px 미만: 아래에서 올라오는 창 */
  @media (max-width: 899px) {
    top: auto;
    right: 0;
    left: 0;
    width: auto;
    max-height: 84vh;
    padding: 22px max(20px, env(safe-area-inset-right, 0px)) calc(28px + env(safe-area-inset-bottom, 0px))
      max(20px, env(safe-area-inset-left, 0px));
    border-radius: var(--r-lg) var(--r-lg) 0 0;
    transform: ${({ $isOpen }) => ($isOpen ? 'none' : 'translateY(105%)')};
    /* 맨 위 손잡이 */
    &::before {
      content: '';
      display: block;
      flex: none;
      width: 40px;
      height: 5px;
      margin: -8px auto 12px;
      border-radius: var(--r-xs);
      background: var(--line-2);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`

const TermError = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  color: var(--cocoa);
  font-size: var(--fs-md);
`

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  b {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  b > span {
    display: flex;
    color: var(--brand-text);
  }
`

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
  &[hidden] {
    display: none;
  }
  h2 {
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 800;
  }
`

function HelperPanel() {
  const { pathname } = useLocation()
  const helperOpen = useUiStore((state) => state.helperOpen)
  const toggleHelper = useUiStore((state) => state.toggleHelper)
  const isWide = useSyncExternalStore(subscribeWide, getIsWide, () => true)
  const [keyword, setKeyword] = useState('')
  const inputRef = useRef(null)
  // 처음 열린 적이 있는지 (한 번 true가 되면 그대로) / status: loading, done, error
  const [isTermNeeded, setIsTermNeeded] = useState(false)
  const [termAttempt, setTermAttempt] = useState(0)
  const [termResult, setTermResult] = useState({ status: 'loading', terms: [] })
  if (helperOpen && !isTermNeeded) setIsTermNeeded(true)
  const { terms } = termResult

  useEffect(() => {
    if (!isTermNeeded) return undefined
    let isCancelled = false
    getTerms()
      .then((data) => {
        if (isCancelled) return
        const list = (data ?? []).map((term) => ({ name: term.title, description: term.content }))
        setTermResult({ status: 'done', terms: list })
      })
      .catch(() => {
        if (!isCancelled) setTermResult({ status: 'error', terms: [] })
      })
    return () => {
      isCancelled = true
    }
  }, [isTermNeeded, termAttempt])

  const handleTermRetry = () => {
    setTermResult({ status: 'loading', terms: [] })
    setTermAttempt((count) => count + 1)
  }

  // 화면을 옮기거나 폭이 바뀌면 열림을 맞춤: 1180px 이상은 (접어 두는 화면이 아니고 닫아 둔 적이 없으면) 열림, 미만은 닫힘
  useLayoutEffect(() => {
    const { helperClosed } = useUiStore.getState()
    useUiStore.setState({ helperOpen: isWide && !helperClosed && !isFoldedPath(pathname) })
  }, [pathname, isWide])

  // 1180px 미만에서 열리면 검색칸에 커서
  useEffect(() => {
    if (!helperOpen || isWide) return undefined
    const timer = setTimeout(() => inputRef.current?.focus(), 60)
    return () => clearTimeout(timer)
  }, [helperOpen, isWide])

  // 1180px 미만에서 열려 있을 때 Esc로 닫기
  useEffect(() => {
    if (!helperOpen || isWide) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') toggleHelper()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [helperOpen, isWide, toggleHelper])

  return (
    <>
      {helperOpen && !isWide && <Scrim onClick={toggleHelper} />}
      <Panel id="helper" aria-label="대출 도우미" $isOpen={helperOpen} hidden={isWide && !helperOpen}>
        <Head>
          <b>
            <span>
              <Icon name="help" />
            </span>
            대출 도우미
          </b>
          <IconButton aria-label="도우미 닫기" onClick={toggleHelper}>
            <Icon name="close" />
          </IconButton>
        </Head>
        <Section>
          <h2>모르는 말이 있나요</h2>
          <HelperSearch
            keyword={keyword}
            onKeywordChange={setKeyword}
            terms={terms}
            isReady={termResult.status === 'done'}
            inputRef={inputRef}
          />
          {termResult.status === 'error' && (
            <TermError role="alert">
              용어를 불러오지 못했어요
              <Button $variant="outline" $size="sm" onClick={handleTermRetry}>
                다시 시도
              </Button>
            </TermError>
          )}
        </Section>
        <Section hidden={keyword.trim() !== ''}>
          <h2>이 화면에서 자주 보는 말</h2>
          <HelperContextTerms terms={terms} />
        </Section>
        <Section>
          <h2>바로가기</h2>
          <HelperLinks />
        </Section>
      </Panel>
    </>
  )
}

export default HelperPanel
