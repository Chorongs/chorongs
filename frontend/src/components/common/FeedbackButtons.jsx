import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { postFeedback } from '../../api/helpApi'
import useAuthStore from '../../store/useAuthStore'
import useHelpVoteStore, { getVoteKey } from '../../store/useHelpVoteStore'
import useUiStore from '../../store/useUiStore'
import requireLogin from '../../utils/requireLogin'
import Icon from '../ui/Icon'

// CM-19 평가 버튼: 도움돼요 / 별로예요 (높이 30, 오른쪽 끝 정렬). 누르면 평가를 보내고 알림, 같은 버튼을 다시 누르면 취소 (API-42)
// 회원 전용: 비회원은 로그인 안내 창 (requireLogin). 누른 표시는 서버에서 받아 화면을 옮겨도 남음 (useHelpVoteStore)
// 다른 버튼으로 바꾸면 새 값만 보냄. 보내는 중에는 두 버튼 잠금 (E5). 429면 '잠시 후 다시' 안내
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
  const isMember = useAuthStore((state) => state.status === 'member')
  const selected = useHelpVoteStore((state) => state.votes[getVoteKey(type, targetKey)] ?? '')
  const load = useHelpVoteStore((state) => state.load)
  const setVote = useHelpVoteStore((state) => state.setVote)
  const [isSending, setIsSending] = useState(false)

  useEffect(() => {
    if (isMember) load()
  }, [isMember, load])

  const sendVote = async (vote) => {
    if (isSending) return
    const isCancel = vote === selected
    setIsSending(true)
    try {
      await postFeedback({ type, targetKey, vote, cancel: isCancel })
      setVote(type, targetKey, isCancel ? '' : vote)
      if (isCancel) showToast('선택을 취소했어요')
      else showToast(vote === 'UP' ? '알려 주셔서 고마워요' : downText)
    } catch (error) {
      // 401은 axiosInstance가 로그인 안내 창을 띄움 (E4)
      if (error.response?.status === 401) return
      showToast(error.response?.status === 429 ? '잠시 후 다시 시도해 주세요' : '평가를 보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsSending(false)
    }
  }

  const handleVote = (vote) => requireLogin(() => sendVote(vote), '도움말 평가는 회원 전용이에요.')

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
