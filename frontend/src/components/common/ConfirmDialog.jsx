import styled from 'styled-components'
import { Button, DialogActions, DialogTitle } from '../../styles/common'
import Modal from '../ui/Modal'

// 확인 창 공통 틀 (MY 기록 삭제, 진단 리포트 삭제, 로그아웃, 회원 탈퇴, 관리자 승인, 반영, 되돌리기 등이 같이 씀)
// 위 글 title / 그 아래 내용 children (있을 때) / 오른쪽 끝 버튼 줄 [취소] [confirmLabel]
// titleSize: 'md' 질문 한 줄 (기본) / 'lg' 큰 제목 (내용이 있는 창)
// cancelLabel: 취소 버튼 글 (기본 '취소', 찜 취소처럼 동작 이름과 겹치면 '닫기')
// isConfirmDisabled: 확인 버튼 잠금 (누르는 중 E5, 체크 전 등) / [취소], Esc, 바깥 누르기는 onClose
// width: 창 폭 (기본 380) / showClose: 위쪽 닫기 줄 (기본 안 그림)

// 위 글: 질문 한 줄 (md) / 큰 제목 (lg, 공통 DialogTitle). 버튼 줄은 공통 DialogActions
const Question = styled.p`
  margin-bottom: 20px;
  font-size: var(--fs-lg);
  font-weight: 700;
`

function ConfirmDialog({
  isOpen,
  onClose,
  label,
  title,
  titleSize = 'md',
  children,
  confirmLabel,
  onConfirm,
  isConfirmDisabled = false,
  cancelLabel = '취소',
  width = 380,
  showClose = false,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} label={label} width={width} showClose={showClose}>
      {titleSize === 'lg' ? <DialogTitle>{title}</DialogTitle> : <Question>{title}</Question>}
      {children}
      <DialogActions>
        <Button $variant="outline" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button onClick={onConfirm} disabled={isConfirmDisabled}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Modal>
  )
}

export default ConfirmDialog
