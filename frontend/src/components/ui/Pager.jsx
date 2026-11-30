import styled from 'styled-components'
import { IconButton } from '../../styles/common'
import Icon from './Icon'

// UI-28 쪽 넘김: [<<] 첫 쪽 / [<] 이전 쪽 / 쪽 번호 (있는 쪽만큼, 최대 5개) / [>] 다음 쪽 / [>>] 마지막 쪽 (E7)
// 번호는 지금 쪽이 가운데 오게 고르고, 처음과 끝 근처에서는 처음 5개, 마지막 5개
// 쪽이 1개뿐이면 [<<] [<] [1] [>] [>>] 모두 연한 회색 잠금 (목록 아래 자리를 늘 같게)
// page: 지금 쪽 (1부터) / pageCount: 전체 쪽 수 / onChange(쪽 번호) / label: 쪽 넘김 묶음 이름 (화면 읽기용)
// disabled: 목록을 받는 동안 모두 잠금 (E5, 쓰는 쪽이 정함) / 쪽 번호 입력 칸 없음
const MAX_NUMBERS = 5

const Nav = styled.nav`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px;
`

// 왼쪽 화살표: 오른쪽 화살표 아이콘을 돌려 씀
const PrevIcon = styled.span`
  display: inline-flex;
  transform: rotate(180deg);
`

// [<<], [>>]: 화살표 두 개를 겹쳐 붙임
const DoubleIcon = styled.span`
  display: inline-flex;
  transform: ${({ $isPrev }) => ($isPrev ? 'rotate(180deg)' : 'none')};
  & > [data-icon] + [data-icon] {
    margin-left: -10px;
  }
`

// 쪽 번호: 지금 쪽은 주황 바탕 (선택 상태)
const NumberButton = styled.button.attrs({ type: 'button' })`
  min-width: 36px;
  height: 36px;
  padding: 0 8px;
  border: 0;
  border-radius: var(--r-sm);
  background: ${({ $isCurrent }) => ($isCurrent ? 'var(--brand-soft)' : 'transparent')};
  color: ${({ $isCurrent }) => ($isCurrent ? 'var(--brand-text)' : 'var(--ink-2)')};
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: ${({ $isCurrent }) => ($isCurrent ? 800 : 600)};
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background var(--t-fast);
  &:hover:not(:disabled) {
    background: ${({ $isCurrent }) => ($isCurrent ? 'var(--brand-soft)' : 'var(--mist)')};
  }
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`

// 보일 쪽 번호: 지금 쪽이 가운데, 있는 쪽만큼 (최대 5개)
function getPageNumbers(page, pageCount) {
  const count = Math.min(MAX_NUMBERS, pageCount)
  const start = Math.min(Math.max(page - Math.floor(MAX_NUMBERS / 2), 1), pageCount - count + 1)
  return Array.from({ length: count }, (_, index) => start + index)
}

function Pager({ page, pageCount, onChange, label = '쪽 넘김', disabled = false }) {
  const total = Math.max(1, pageCount)
  const current = Math.min(Math.max(1, page), total)
  const isSingle = total === 1
  const isFirst = disabled || current === 1
  const isLast = disabled || current === total

  return (
    <Nav aria-label={label}>
      <IconButton aria-label="첫 쪽" disabled={isFirst} onClick={() => onChange(1)}>
        <DoubleIcon $isPrev>
          <Icon name="chevron_right" size={16} />
          <Icon name="chevron_right" size={16} />
        </DoubleIcon>
      </IconButton>
      <IconButton aria-label="이전 쪽" disabled={isFirst} onClick={() => onChange(current - 1)}>
        <PrevIcon>
          <Icon name="chevron_right" size={16} />
        </PrevIcon>
      </IconButton>
      {getPageNumbers(current, total).map((number) => (
        <NumberButton
          key={number}
          $isCurrent={!isSingle && number === current}
          aria-label={`${number}쪽`}
          aria-current={number === current ? 'page' : undefined}
          disabled={disabled || isSingle}
          onClick={() => number !== current && onChange(number)}
        >
          {number}
        </NumberButton>
      ))}
      <IconButton aria-label="다음 쪽" disabled={isLast} onClick={() => onChange(current + 1)}>
        <Icon name="chevron_right" size={16} />
      </IconButton>
      <IconButton aria-label="마지막 쪽" disabled={isLast} onClick={() => onChange(total)}>
        <DoubleIcon>
          <Icon name="chevron_right" size={16} />
          <Icon name="chevron_right" size={16} />
        </DoubleIcon>
      </IconButton>
    </Nav>
  )
}

export default Pager
