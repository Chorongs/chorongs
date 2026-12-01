import { useState } from 'react'
import styled from 'styled-components'
import { postQuestion } from '../../api/helpApi'
import useUiStore from '../../store/useUiStore'
import { Button, InlineError } from '../../styles/common'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'

// HP-03 의견 남기기 (SCR-11, 자주 묻는 질문 아래): 제목 + 글 입력 10~300자 + 개인정보 안내 + [등록] (API-40, 비회원도 가능)
// 명세서의 '질문 남기기'. 답변 기능이 없어 의견을 받는 칸으로 바꿈: 제목 '의견 남기기', 안내 '자유롭게 내용을 남겨주세요!', 버튼 [등록] (2026-12-01 결정, 명세서 변경 요청)
// 등록에 성공하면 팝업 '소중한 의견 감사해요' + [확인]
// 앞뒤 공백을 빼고 보냄 (E10). 10자 미만은 오류 문구 (서버 기준은 4자), 보내는 중에는 버튼 잠금 (E5), 429는 '잠시 후 다시'
// 주민번호, 계좌번호처럼 보이는 숫자가 있으면 경고 (보내기를 막지는 않음)
// TODO(AD-08, CHORONG-55 Tong-B): 관리자 메뉴 이름은 아직 '질문 남기기 관리'
const MIN_LENGTH = 10
const MAX_LENGTH = 300
// 주민번호(6자리-7자리), 계좌번호(하이픈으로 나눈 세 묶음 또는 이어 쓴 10~14자리) 모양
const PERSONAL_PATTERN = /\d{6}\s?-?\s?[1-4]\d{6}|\d{2,6}-\d{2,6}-\d{2,8}|\d{10,14}/

const Box = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 28px;
  padding: 22px;
  border-radius: var(--r-md);
  background: var(--mist);
  h3 {
    font-size: var(--fs-xl);
    font-weight: 800;
  }
`

const Guide = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 600;
`

const Field = styled.textarea`
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-sm);
  background: var(--paper);
  color: var(--ink);
  font-size: var(--fs-base);
  resize: vertical;
`

const Count = styled.small`
  align-self: flex-end;
  color: var(--muted);
  font-family: var(--f-num);
  font-size: var(--fs-xs);
  font-weight: 700;
`

const Foot = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`

const Thanks = styled.p`
  margin-bottom: 20px;
  font-size: var(--fs-lg);
  font-weight: 700;
  text-align: center;
`

const ThanksActions = styled.div`
  display: flex;
  justify-content: center;
`

const Warn = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--bad);
  font-size: var(--fs-sm);
  font-weight: 700;
`

function FaqAskBox() {
  const showToast = useUiStore((state) => state.showToast)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isDone, setIsDone] = useState(false)

  const handleChange = (event) => {
    setText(event.target.value)
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSending) return
    const content = text.trim()
    if (content.length < MIN_LENGTH) {
      setError(`${MIN_LENGTH}글자 이상 적어 주세요`)
      return
    }
    setIsSending(true)
    try {
      await postQuestion(content)
      setText('')
      setIsDone(true)
    } catch (failure) {
      showToast(failure.response?.status === 429 ? '잠시 후 다시 시도해 주세요' : '의견을 보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsSending(false)
    }
  }

  const closeThanks = () => setIsDone(false)

  return (
    <>
      <Box as="form" onSubmit={handleSubmit} noValidate>
        <h3>의견 남기기</h3>
        <Guide>자유롭게 내용을 남겨주세요!</Guide>
        <Field
          rows={3}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={handleChange}
          placeholder="예) 전세대출과 월세대출의 차이를 한눈에 비교할 수 있으면 좋겠어요"
          aria-label="의견"
        />
        <Count>
          {text.length}/{MAX_LENGTH}
        </Count>
        <InlineError>{error}</InlineError>
        <InlineError>
          {PERSONAL_PATTERN.test(text) ? '주민번호나 계좌번호처럼 보이는 숫자가 있어요. 지우고 보내 주세요' : ''}
        </InlineError>
        <Foot>
          <Warn>
            <Icon name="alert" size={15} />
            개인정보(주민번호, 계좌번호 등)는 적지 마세요.
          </Warn>
          <Button type="submit" $size="sm" disabled={isSending}>
            등록
          </Button>
        </Foot>
      </Box>
      <Modal isOpen={isDone} onClose={closeThanks} label="의견 등록 완료" width={340} showClose={false}>
        <Thanks>소중한 의견 감사해요</Thanks>
        <ThanksActions>
          <Button onClick={closeThanks}>확인</Button>
        </ThanksActions>
      </Modal>
    </>
  )
}

export default FaqAskBox
