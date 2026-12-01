import { useState } from 'react'
import styled from 'styled-components'
import { postFeedback } from '../../api/helpApi'
import useUiStore from '../../store/useUiStore'
import Icon from '../ui/Icon'

// CM-19 평가 버튼: 도움돼요 / 별로예요 (높이 30, 오른쪽 끝 정렬). 누르면 평가를 보내고 알림, 같은 버튼을 다시 누르면 취소 (API-42)
// 서버는 개수만 더하므로, 다른 버튼으로 바꾸면 앞에 누른 것을 먼저 취소하고 새로 보냄
// 보내는 중에는 두 버튼 잠금 (E5). 429면 '잠시 후 다시' 안내. 누른 표시는 화면을 벗어나면 사라짐
// props: type ('FAQ' | 'TERM' | 'TIP'), targetKey (helpId), downText ([별로예요]를 눌렀을 때 알림 글)
const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 12px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 600;
  line-height: 1.5;
`

const Buttons = styled.div`
  display: flex;
  gap: 6px;
`

const VoteButton = styled.button.attrs({ type: 'button' })`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-xs);
  background: var(--paper);
  color: var(--ink-2);
  font-size: var(--fs-sm);
  font-weight: 700;
  &[aria-pressed='true'] {
    border-color: var(--brand);
    background: var(--brand-soft);
    color: var(--brand-text);
  }
`

const VOTES = [
  { value: 'UP', label: '도움돼요', icon: 'thumb_up' },
  { value: 'DOWN', label: '별로예요', icon: 'thumb_down' },
]

function FeedbackButtons({ type, targetKey, downText = '알려 주셔서 고마워요', className }) {
  const showToast = useUiStore((state) => state.showToast)
  const [selected, setSelected] = useState('')
  const [isSending, setIsSending] = useState(false)

  const handleVote = async (vote) => {
    if (isSending) return
    setIsSending(true)
    try {
      if (selected) {
        await postFeedback({ type, targetKey, vote: selected, cancel: true })
        setSelected('')
      }
      if (vote === selected) {
        showToast('선택을 취소했어요')
      } else {
        await postFeedback({ type, targetKey, vote, cancel: false })
        setSelected(vote)
        showToast(vote === 'UP' ? '알려 주셔서 고마워요' : downText)
      }
    } catch (error) {
      showToast(error.response?.status === 429 ? '잠시 후 다시 시도해 주세요' : '평가를 보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Row className={className}>
      <span>도움이 됐나요?</span>
      <Buttons role="group" aria-label="도움이 됐나요?">
        {VOTES.map((vote) => (
          <VoteButton
            key={vote.value}
            aria-pressed={selected === vote.value}
            disabled={isSending}
            onClick={() => handleVote(vote.value)}
          >
            <Icon name={vote.icon} size={14} />
            {vote.label}
          </VoteButton>
        ))}
      </Buttons>
    </Row>
  )
}

export default FeedbackButtons
