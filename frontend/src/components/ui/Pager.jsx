import { useState } from 'react'
import styled from 'styled-components'
import { IconButton } from '../../styles/common'
import Icon from './Icon'

// UI-28 쪽 넘김: [<<] 이전 묶음 / [<] 이전 쪽 / 쪽 번호 (최대 10개) / [>] 다음 쪽 / [>>] 다음 묶음 (E7)
// 번호 줄은 그대로 두고 지금 쪽만 주황. 줄이 움직이는 때만:
//   줄의 마지막 번호로 가면 (번호, [>]) 그 쪽이 첫 자리로 ([1]…[10]에서 10 → [10]…[19])
//   줄의 첫 번호로 가면 (번호, [<], 첫 쪽이 1이 아닐 때) 그 쪽이 마지막 자리로 ([10]…[19]에서 10 → [1]…[10])
//   [<<] [>>]는 지금 줄의 첫 번호에서 10쪽 앞뒤로 가고 그 쪽부터 10개 (1 → 11 → 21). 마지막 묶음은 10개보다 적게
//   밖에서 쪽이 바뀌면 (칩을 바꿔 1쪽으로 등) 그 쪽이 보이게 맞춤
// 쪽이 1개뿐이면 [<<] [<] [1] [>] [>>] 모두 연한 회색 잠금 (목록 아래 자리를 늘 같게)
// page: 지금 쪽 (1부터) / pageCount: 전체 쪽 수 / onChange(쪽 번호) / label: 쪽 넘김 묶음 이름 (화면 읽기용)
// disabled: 목록을 받는 동안 모두 잠금 (E5, 쓰는 쪽이 정함) / 쪽 번호 입력 칸 없음
const MAX_NUMBERS = 10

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

// 쪽 번호: 바탕 없이 글자만, 지금 쪽은 주황 굵은 글자 (선택 상태, 다른 선택 강조와 같은 주황). 숫자는 칸 가운데
const NumberButton = styled.button.attrs({ type: 'button' })`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 32px;
  height: 36px;
  padding: 0 4px;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: ${({ $isCurrent }) => ($isCurrent ? 'var(--brand-text)' : 'var(--cocoa)')};
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: ${({ $isCurrent }) => ($isCurrent ? 800 : 500)};
  font-variant-numeric: tabular-nums;
  line-height: 1;
  cursor: pointer;
  transition: color var(--t-fast);
  &:hover:not(:disabled) {
    color: ${({ $isCurrent }) => ($isCurrent ? 'var(--brand-text)' : 'var(--ink)')};
  }
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
`

// 쪽이 줄 밖이면 보이게 맞춘 줄의 첫 번호 (앞쪽이면 그 쪽이 마지막 자리, 뒤쪽이면 첫 자리)
function fitStart(start, page) {
  if (page < start) return Math.max(1, page - MAX_NUMBERS + 1)
  if (page > start + MAX_NUMBERS - 1) return page
  return start
}

function Pager({ page, pageCount, onChange, label = '쪽 넘김', disabled = false }) {
  const total = Math.max(1, pageCount)
  const current = Math.min(Math.max(1, page), total)
  const isSingle = total === 1
  const isFirst = disabled || current === 1
  const isLast = disabled || current === total
  // 줄의 첫 번호: 처음에는 지금 쪽이 든 10개 묶음
  const [savedStart, setSavedStart] = useState(() => Math.floor((current - 1) / MAX_NUMBERS) * MAX_NUMBERS + 1)
  // 전체 쪽 수가 줄어 기억한 첫 번호를 넘으면 마지막 10개 묶음부터 (번호가 하나만 남지 않게)
  const baseStart = savedStart > total ? Math.max(1, total - MAX_NUMBERS + 1) : savedStart
  const start = fitStart(baseStart, current)
  const end = Math.min(start + MAX_NUMBERS - 1, total)
  const numbers = Array.from({ length: end - start + 1 }, (_, index) => start + index)

  // 한 쪽으로 가기 (번호, [<] [>]): 줄 끝이면 그 쪽이 첫 자리, 줄 처음이면 마지막 자리, 가운데면 줄 그대로
  const goTo = (target) => {
    if (target >= end && end < total) setSavedStart(target)
    else if (target <= start && start > 1) setSavedStart(Math.max(1, target - MAX_NUMBERS + 1))
    else setSavedStart(start)
    onChange(target)
  }

  // [<<] [>>]: 줄의 첫 번호에서 10쪽 앞뒤, 그 쪽부터 10개
  const jumpTo = (nextStart) => {
    setSavedStart(nextStart)
    onChange(nextStart)
  }
  const hasPrevBlock = !disabled && start > 1
  const hasNextBlock = !disabled && start + MAX_NUMBERS <= total

  return (
    <Nav aria-label={label}>
      <IconButton aria-label="이전 10쪽" disabled={!hasPrevBlock} onClick={() => jumpTo(Math.max(1, start - MAX_NUMBERS))}>
        <DoubleIcon $isPrev>
          <Icon name="chevron_right" size={16} />
          <Icon name="chevron_right" size={16} />
        </DoubleIcon>
      </IconButton>
      <IconButton aria-label="이전 쪽" disabled={isFirst} onClick={() => goTo(current - 1)}>
        <PrevIcon>
          <Icon name="chevron_right" size={16} />
        </PrevIcon>
      </IconButton>
      {numbers.map((number) => (
        <NumberButton
          key={number}
          $isCurrent={!isSingle && number === current}
          aria-label={`${number}쪽`}
          aria-current={number === current ? 'page' : undefined}
          disabled={disabled || isSingle}
          onClick={() => number !== current && goTo(number)}
        >
          {number}
        </NumberButton>
      ))}
      <IconButton aria-label="다음 쪽" disabled={isLast} onClick={() => goTo(current + 1)}>
        <Icon name="chevron_right" size={16} />
      </IconButton>
      <IconButton aria-label="다음 10쪽" disabled={!hasNextBlock} onClick={() => jumpTo(start + MAX_NUMBERS)}>
        <DoubleIcon>
          <Icon name="chevron_right" size={16} />
          <Icon name="chevron_right" size={16} />
        </DoubleIcon>
      </IconButton>
    </Nav>
  )
}

export default Pager
