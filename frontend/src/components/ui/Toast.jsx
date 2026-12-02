import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import styled, { keyframes } from 'styled-components'
import useUiStore from '../../store/useUiStore'
import { IconButton } from '../../styles/common'
import Icon from './Icon'

// UI-21 알림 메시지: 어두운 띠 (글 왼쪽, 오른쪽 X)
// 창 (UI-15 Modal, role="dialog")이 열려 있으면 맨 위 창의 아래쪽 안에, 없으면 화면 아래 가운데
// 뜬 동안은 뒤 화면 전체를 연하게 덮어 누를 수 없게 하고, X, Esc를 누르거나 30초가 지나면 닫힘 (새 알림이 오면 바꿔 보이고 시간 다시 셈)
// 뜨면 X에 커서를 두고 다른 곳으로 빠져나가도 X로 되돌림, 닫히면 원래 있던 곳으로 돌아감
const TOAST_MS = 30000
const DIALOG_GAP = 16 // 창 안에 뜰 때 창 테두리와 띄우는 간격
const TRACK_MS = 200 // 뜬 동안 맨 위 창 자리를 다시 재는 간격 (창이 닫히거나 크기가 바뀌면 따라감)

// 맨 위 창(마지막 role="dialog")의 화면 안 자리 → 알림 띠를 둘 왼쪽, 폭, 아래 간격. 창이 없으면 null (화면 아래)
// 오른쪽 끝은 쓰지 않음: 창이 열려 스크롤이 잠긴 동안 비워 둔 스크롤바 자리 때문에 화면 폭 기준이 어긋남
function findDialogPlace() {
  const dialogs = document.querySelectorAll('[role="dialog"]')
  const dialog = dialogs[dialogs.length - 1]
  if (!dialog) return null
  const rect = dialog.getBoundingClientRect()
  return {
    left: Math.round(rect.left) + DIALOG_GAP,
    width: Math.round(rect.width) - DIALOG_GAP * 2,
    bottom: Math.round(window.innerHeight - rect.bottom) + DIALOG_GAP,
  }
}

const isSamePlace = (a, b) => a === b || (a && b && a.left === b.left && a.width === b.width && a.bottom === b.bottom)

// 아래에서 살짝 올라오며 나타난다 (모바일은 탭바 66 위)
const rise = keyframes`
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
`

// 뒤 화면 전체를 연하게 덮는 막: 알림이 닫히기 전에는 뒤를 누를 수 없음
const Veil = styled.div`
  position: fixed;
  inset: 0;
  z-index: 95;
  background: color-mix(in srgb, var(--paper) 55%, transparent);
`

// 띠 자리: 창 안이면 그 창의 왼쪽, 아래에 맞추고 창 폭만큼, 아니면 화면 아래 가운데
const Row = styled.div`
  position: fixed;
  right: ${({ $place }) => ($place ? 'auto' : '16px')};
  bottom: ${({ $place }) => ($place ? `${$place.bottom}px` : 'calc(28px + env(safe-area-inset-bottom))')};
  left: ${({ $place }) => ($place ? `${$place.left}px` : '16px')};
  width: ${({ $place }) => ($place ? `${$place.width}px` : 'auto')};
  z-index: 95;
  display: flex;
  justify-content: center;
  @media (max-width: 899px) {
    bottom: ${({ $place }) => ($place ? `${$place.bottom}px` : 'calc(28px + 66px + env(safe-area-inset-bottom))')};
  }
`

const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  width: ${({ $isInDialog }) => ($isInDialog ? '100%' : 'auto')};
  max-width: ${({ $isInDialog }) => ($isInDialog ? '100%' : '672px')};
  min-height: 48px;
  padding: 6px 6px 6px 16px;
  border-radius: var(--r-xs);
  background: var(--ink);
  box-shadow: var(--shadow-pop);
  color: var(--paper);
  animation: ${rise} var(--t-pop) ease-out;
`

const Message = styled.p`
  flex: 1;
  min-width: 0;
  font-size: var(--fs-md);
  line-height: 1.5;
`

// X: 어두운 띠 위라 밝은 글자색, 마우스를 올리면 밝은 바탕을 살짝
const CloseButton = styled(IconButton)`
  flex: none;
  color: var(--paper);
  &:hover:not(:disabled) {
    background: color-mix(in srgb, var(--paper) 16%, transparent);
    color: var(--paper);
  }
`

function Toast() {
  const toast = useUiStore((state) => state.toast)
  const [hiddenId, setHiddenId] = useState(null)
  const [place, setPlace] = useState(null)
  const closeRef = useRef(null)

  const isVisible = toast !== null && hiddenId !== toast.id
  const visibleId = isVisible ? toast.id : null

  // 30초 뒤 저절로 닫힘 (새 알림이 오면 시간 다시 셈)
  useEffect(() => {
    if (visibleId === null) return undefined
    const timer = setTimeout(() => setHiddenId(visibleId), TOAST_MS)
    return () => clearTimeout(timer)
  }, [visibleId])

  // 띠 자리: 그리기 전에 한 번 재고, 뜬 동안 창이 닫히거나 크기가 바뀌면 따라감
  useLayoutEffect(() => {
    if (visibleId === null) return undefined
    const measure = () => {
      const next = findDialogPlace()
      setPlace((prev) => (isSamePlace(prev, next) ? prev : next))
    }
    measure()
    const timer = setInterval(measure, TRACK_MS)
    window.addEventListener('resize', measure)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', measure)
    }
  }, [visibleId])

  // 커서: 뜨면 X로, 뒤 화면으로 빠져나가면 다시 X로 (그 자리는 닫힌 뒤 돌아갈 곳으로 기억). Esc는 알림만 닫음 (뒤 창은 그대로)
  useEffect(() => {
    if (visibleId === null) return undefined
    const close = closeRef.current
    let returnTo = document.activeElement
    close?.focus()
    const handleFocusIn = (event) => {
      if (!close || event.target === close) return
      returnTo = event.target
      close.focus()
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setHiddenId(visibleId)
      } else if (event.key === 'Tab') {
        event.preventDefault()
        close?.focus()
      }
    }
    document.addEventListener('focusin', handleFocusIn)
    document.addEventListener('keydown', handleKeyDown, true)
    return () => {
      document.removeEventListener('focusin', handleFocusIn)
      document.removeEventListener('keydown', handleKeyDown, true)
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus()
    }
  }, [visibleId])

  return (
    <div role="status">
      {isVisible && (
        <>
          <Veil />
          <Row $place={place}>
            <Bar $isInDialog={place !== null}>
              <Message>{toast.message}</Message>
              <CloseButton ref={closeRef} aria-label="알림 닫기" onClick={() => setHiddenId(toast.id)}>
                <Icon name="close" />
              </CloseButton>
            </Bar>
          </Row>
        </>
      )}
    </div>
  )
}

export default Toast
