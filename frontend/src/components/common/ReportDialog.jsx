import { useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import * as productApi from '../../api/productApi'
import { REPORT_CONTENT_MAX, REPORT_TYPE_OPTIONS } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { Button, ChipGrid, FormField, FormLabel, InlineError } from '../../styles/common'
import ChipGroup from '../ui/ChipGroup'
import Modal from '../ui/Modal'

// CM-16 상품 신고 창: 사유 6개 중 1개 + 기타일 때만 내용 (필수, 100자) → API-37
// 상품 상세 창(CM-07)이 회원 확인(requireLogin) 뒤에 엶. 창을 열 때마다 새로 그려서 사유, 내용은 처음 값
// 성공 → 창 닫기 + 알림 + 상세 창 머리 버튼이 회색 [신고함]으로 (onReported)
// 409 ALREADY_REPORTED → 알림 + 창 닫기 + [신고함] / 409 NOT_REPORTABLE → 알림 + 창 닫기
// 401은 공통 처리(E4)가 로그인 안내 창을 띄우고, 이 창과 적던 내용은 그대로 둠
const Title = styled.h2`
  margin-bottom: 20px;
  font-size: var(--fs-h3);
  font-weight: 800;
`

const Fields = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
`

const Textarea = styled.textarea`
  width: 100%;
  min-height: 96px;
  padding: 12px 16px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-sm);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: var(--fs-lg);
  resize: none;
`

// 글자 수: 입력칸 아래 오른쪽 끝
const Count = styled.span`
  align-self: flex-end;
  color: var(--muted);
  font-family: var(--f-num);
  font-size: var(--fs-xs);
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

const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`

function ReportDialog({ productId, onClose, onReported }) {
  const showToast = useUiStore((state) => state.showToast)
  const closeProduct = useUiStore((state) => state.closeProduct)
  const [reportType, setReportType] = useState(null)
  const [content, setContent] = useState('')
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)

  const isEtc = reportType === 'ETC'

  const handleType = (value) => {
    setReportType(value)
    setError('')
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
      showToast('신고했어요. 관리자가 살펴볼게요')
      onReported()
    } catch (err) {
      const status = err.response?.status
      const code = err.response?.data?.code
      if (code === 'ALREADY_REPORTED') {
        showToast('이미 신고한 상품이에요. 상품마다 한 번만 신고할 수 있어요')
        onReported()
      } else if (code === 'NOT_REPORTABLE') {
        showToast('지금은 신고할 수 없는 상품이에요')
        onClose()
      } else if (status === 429) {
        setError('잠시 후 다시 시도해 주세요.')
      } else if (status !== 401) {
        setError(err.response?.data?.message ?? '신고하지 못했어요. 다시 시도해 주세요.')
      }
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Modal isOpen onClose={onClose} label="상품 신고" width={460} isTop showClose={false}>
      <Title>어떤 점이 이상한가요?</Title>
      <Fields>
        <ChipGrid>
          <ChipGroup options={REPORT_TYPE_OPTIONS} value={reportType} onChange={handleType} label="신고 사유" />
        </ChipGrid>

        {isEtc && (
          <FormField>
            <FormLabel as="label" htmlFor="report-content">
              내용
            </FormLabel>
            <Textarea
              id="report-content"
              value={content}
              maxLength={REPORT_CONTENT_MAX}
              placeholder="이상한 점을 적어 주세요"
              onChange={(event) => setContent(event.target.value)}
            />
            <Count>
              {content.length}/{REPORT_CONTENT_MAX}
            </Count>
            <Hint>이름, 연락처 같은 개인정보는 적지 마세요.</Hint>
          </FormField>
        )}

        {reportType === 'ILLEGAL_AD' && (
          <Notice $variant="warn">
            불법 금융 피해는 공식 기관에 신고해야 해요.
            <HelpLink to="/help/illegal" onClick={closeProduct}>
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

      <Actions>
        <Button onClick={handleSubmit} disabled={isPending}>
          신고하기
        </Button>
        <Button $variant="outline" onClick={onClose}>
          닫기
        </Button>
      </Actions>
    </Modal>
  )
}

export default ReportDialog
