import { useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import * as productApi from '../../api/productApi'
import { REPORT_CONTENT_MAX, REPORT_TYPE_OPTIONS } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import {
  Button,
  CharCount,
  ChipGrid,
  DialogActions,
  DialogNote,
  DialogTitle,
  FormField,
  FormLabel,
  InlineError,
  Textarea,
} from '../../styles/common'
import ChipGroup from '../ui/ChipGroup'
import Modal from '../ui/Modal'

// CM-16 상품 신고 창: 사유 6개 중 1개 + 기타일 때만 내용 (필수, 100자) → API-37
// 상품 상세 창(CM-07)이 회원 확인(requireLogin) 뒤에 엶. 창을 열 때마다 새로 그려서 사유, 내용은 처음 값
// 성공, 409 ALREADY_REPORTED, 409 NOT_REPORTABLE → 같은 자리에 결과 창 (RESULT) → [확인]으로 닫음
// 성공, 이미 신고는 닫으면 상세 창 머리 버튼이 회색 [신고함]으로 (onReported), 신고 불가는 그냥 닫음 (onClose)
// 401은 공통 처리(E4)가 로그인 안내 창을 띄우고, 이 창과 적던 내용은 그대로 둠
// 제목, 버튼 줄은 공통 DialogTitle, DialogActions
const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
`

// 안쪽 회색 칸 (안내 칸 16px 18px)
const Notice = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: ${({ $variant }) => ($variant === 'warn' ? 'var(--warn-soft)' : 'var(--mist)')};
  color: ${({ $variant }) => ($variant === 'warn' ? 'var(--warn)' : 'var(--ink-2)')};
  font-size: var(--fs-sm);
  line-height: 1.6;
`

const HelpLink = styled(Link)`
  color: var(--brand-text);
  font-weight: 700;
  text-decoration: underline;
`

const Hint = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--fs-xs);
`

// 결과 창 글 (알림은 잠깐 떴다 사라져 잘 안 보여 신고 창 자리에 창으로 띄움) / isReported: 닫으면 상세 창 버튼을 [신고함]으로
const RESULT = {
  DONE: { title: '신고했어요', note: '관리자가 살펴볼게요.', isReported: true },
  ALREADY_REPORTED: { title: '이미 신고한 상품이에요', note: '상품마다 한 번만 신고할 수 있어요.', isReported: true },
  NOT_REPORTABLE: { title: '지금은 신고할 수 없는 상품이에요', note: null, isReported: false },
}

function ReportDialog({ productId, onClose, onReported }) {
  const closeProduct = useUiStore((state) => state.closeProduct)
  const [reportType, setReportType] = useState(null)
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)
  const [result, setResult] = useState(null) // RESULT 키 (DONE, ALREADY_REPORTED, NOT_REPORTABLE), 없으면 신고 창

  const isEtc = reportType === 'ETC'

  // 보내는 중에는 닫지 않음 ([닫기], Esc, 바깥 누르기): 닫은 뒤 성공 응답이 오면 [신고함]으로 바뀌지 않으므로
  const handleClose = () => {
    if (!isPending) onClose()
  }

  const handleType = (value) => {
    setReportType(value)
    setError('')
  }

  // 내용을 고치면 '내용을 적어 주세요' 같은 오류 글을 지움
  const handleContent = (value) => {
    setContent(value)
    setError('')
  }

  // 도움말 링크: 상세 창까지 닫고 이동. 보내는 중에는 막음 (창이 닫히면 성공해도 [신고함]으로 안 바뀜)
  const handleHelpLink = (event) => {
    if (isPending) {
      event.preventDefault()
      return
    }
    closeProduct()
  }

  const handleSubmit = async () => {
    // 보내기 전에 먼저 검사 (E2): 사유 없음, 기타인데 내용 없음 → 요청 안 보냄
    const trimmed = content.trim()
    if (!reportType) {
      setError('신고 사유를 골라 주세요.')
      return
    }
    if (isEtc && trimmed === '') {
      setError('기타를 고르면 내용을 적어 주세요.')
      return
    }
    setError('')
    setIsPending(true)
    try {
      await productApi.postReport(productId, isEtc ? { reportType, content: trimmed } : { reportType })
      setResult('DONE')
    } catch (err) {
      const status = err.response?.status
      const code = err.response?.data?.code
      if (code === 'ALREADY_REPORTED' || code === 'NOT_REPORTABLE') {
        setResult(code)
      } else if (status === 429) {
        setError('잠시 후 다시 시도해 주세요.')
      } else if (status !== 401) {
        setError(err.response?.data?.message ?? '신고하지 못했어요. 다시 시도해 주세요.')
      }
    } finally {
      setIsPending(false)
    }
  }

  // 결과 창: [확인]이나 Esc, 바깥 누르기로 닫음 (신고했거나 이미 신고했으면 상세 창 버튼이 [신고함]으로)
  if (result) {
    const { title, note, isReported } = RESULT[result]
    const handleDone = isReported ? onReported : onClose
    return (
      // key: 신고 창과 다른 창으로 새로 그려야 [확인]에 초점이 가고 화면 낭독기가 새 제목을 읽음
      <Modal key="result" isOpen onClose={handleDone} label={title} width={380} isTop showClose={false}>
        <DialogTitle>{title}</DialogTitle>
        {note && <DialogNote $isAlone>{note}</DialogNote>}
        <DialogActions>
          <Button onClick={handleDone}>확인</Button>
        </DialogActions>
      </Modal>
    )
  }

  return (
    <Modal key="form" isOpen onClose={handleClose} label="상품 신고" width={460} isTop showClose={false}>
      <DialogTitle>어떤 점이 이상한가요?</DialogTitle>
      <Fields>
        <ChipGrid>
          <ChipGroup options={REPORT_TYPE_OPTIONS} value={reportType} onChange={handleType} label="신고 사유" />
        </ChipGrid>

        {isEtc && (
          <FormField>
            <FormLabel as="label" htmlFor="report-content">
              내용
            </FormLabel>
            {/* 화면 낭독기가 글자 수와 개인정보 안내도 같이 읽게 aria-describedby로 이음 */}
            <Textarea
              id="report-content"
              value={content}
              maxLength={REPORT_CONTENT_MAX}
              placeholder="이상한 점을 적어 주세요"
              aria-required="true"
              aria-describedby="report-content-count report-content-hint"
              onChange={(event) => handleContent(event.target.value)}
            />
            <CharCount id="report-content-count">
              {content.length}/{REPORT_CONTENT_MAX}
            </CharCount>
            <Hint id="report-content-hint">이름, 연락처 같은 개인정보는 적지 마세요.</Hint>
          </FormField>
        )}

        {reportType === 'ILLEGAL_AD' && (
          <Notice $variant="warn">
            불법 금융 피해는 공식 기관에 신고해야 해요.
            <HelpLink to="/help/illegal" onClick={handleHelpLink}>
              도움말 불법 금융 대응 보기
            </HelpLink>
          </Notice>
        )}

        <Notice>
          <span>상품마다 한 번만 신고할 수 있어요. 관리자가 확인해요.</span>
          <span>처리 결과는 따로 알려 드리지 않아요.</span>
        </Notice>
        <InlineError>{error}</InlineError>
      </Fields>

      <DialogActions>
        <Button onClick={handleSubmit} disabled={isPending}>
          신고하기
        </Button>
        <Button $variant="outline" onClick={handleClose} disabled={isPending}>
          닫기
        </Button>
      </DialogActions>
    </Modal>
  )
}

export default ReportDialog
