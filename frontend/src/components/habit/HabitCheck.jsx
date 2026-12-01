import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import useUiStore from '../../store/useUiStore'
import { Chip, FormField, FormLabel, Panel, SegmentedFull } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import {
  AMOUNT_CAP_MESSAGE,
  capInput,
  formatAmount,
  formatReadableWon,
  formatSigned,
  getBreakdown,
  getFixedItems,
  getFixedTotal,
  getGoalMessage,
  getGoalPlan,
  getPartItems,
  getSavingTips,
  getTopSpending,
  getVariableTotal,
  toAmount,
  MAX_AMOUNT,
  MAX_ITEMS,
  MIN_AMOUNT,
  sumOf,
} from '../../utils/habit'
import Medal from '../common/Medal'
import Icon from '../ui/Icon'
import NumberField from '../ui/NumberField'
import Segmented from '../ui/Segmented'
import HabitAdjustList from './HabitAdjustList'
import HabitExpenseForm from './HabitExpenseForm'

// HB-01 소비 습관 분석 (SCR-10, /diagnosis/habit): 지출을 넣으면 바로 남는 돈을 계산 (프론트, utils/habit.js)
// 왼쪽 입력: 대출 있음/없음, 월 실수령액, 목표 남는 돈, 예시 → 고정지출, 비고정지출 (HB-03)
// 오른쪽 결과: 월 지출 구성(남는 돈, 목표 문구 포함) → 비고정지출 막대와 고른 항목의 실천 포인트 (HB-02) → 바로가기 (좁은 화면은 입력 아래)
// 입력값은 이 탭에만 임시 저장 (sessionStorage 'habitInput', 탭을 닫거나 로그아웃하면 삭제)
// 서버로 보내지 않고 console에 출력하지 않는다 (E6)
const STORAGE_KEY = 'habitInput'

const LOAN_OPTIONS = [
  { value: true, label: '대출 있어요' },
  { value: false, label: '대출 없어요' },
]

// 예시 값 (원): 고정지출 [이름, 금액, 이름 고정 종류], 비고정지출 [이름, 금액]
const PRESETS = {
  base: {
    hasLoan: true,
    income: 2800000,
    goal: '',
    fixed: [['관리비', 70000], ['통신비', 50000], ['월세', 400000], ['대출 상환', 350000, 'loan'], ['저축', 250000, 'save']],
    variable: [['식비', 400000], ['교통', 80000], ['사치·여가', 150000], ['기타', 80000]],
  },
  rookie: {
    hasLoan: true,
    income: 2500000,
    goal: 300000,
    fixed: [['월세', 450000], ['관리비', 75000], ['통신비', 55000], ['보험', 48000], ['대출 상환', 200000, 'loan'], ['저축', 300000, 'save']],
    variable: [['식비', 445000], ['교통', 95000], ['사치·여가', 250000], ['기타', 100000]],
  },
  solo: {
    hasLoan: false,
    income: 1200000,
    goal: 100000,
    fixed: [['월세', 350000], ['관리비', 45000], ['통신비', 38000], ['대출 상환', '', 'loan'], ['저축', 50000, 'save']],
    variable: [['식비', 345000], ['교통', 55000], ['사치·여가', 120000], ['기타', 50000]],
  },
  empty: {
    hasLoan: true,
    income: '',
    goal: '',
    fixed: [['대출 상환', '', 'loan'], ['저축', '', 'save']],
    variable: [['식비', ''], ['교통', ''], ['사치·여가', ''], ['기타', '']],
  },
}

const PRESET_BUTTONS = [
  { key: 'rookie', label: '사회초년생 예시' },
  { key: 'solo', label: '자취생 예시' },
  { key: 'empty', label: '전체 비우기' },
]

const Layout = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 392px) minmax(0, 1fr);
  gap: 28px;
  align-items: start;
  @media (max-width: 1100px) {
    grid-template-columns: minmax(0, 356px) minmax(0, 1fr);
    gap: 20px;
  }
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

// 시안 .hb-panel: 입력칸은 높이 48, 흐린 안내 글자
const Form = styled(Panel)`
  display: flex;
  flex-direction: column;
  gap: 20px;
  & div:has(> input) {
    height: 48px;
  }
  & input::placeholder {
    color: var(--muted);
    font-family: var(--f-ui);
    font-size: var(--fs-base);
    font-weight: 500;
  }
  @media (min-width: 900px) and (max-width: 1100px) {
    padding: 22px;
  }
`

const Top = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  & input {
    padding: 0 10px;
  }
  /* 아주 좁은 휴대폰: 10조원(1,000,000,000)이 잘리지 않게 이름 칸 여백과 숫자를 줄임 */
  @media (max-width: 379px) {
    & div:has(> input) > label {
      min-width: 0;
      padding: 0 8px;
    }
    & input {
      padding: 0 6px;
      font-size: var(--fs-md);
    }
  }
`

const LoanField = styled(FormField)`
  gap: 6px;
`

const Presets = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 600;
  white-space: nowrap;
  /* 안내 글과 버튼 3개를 한 줄에 두려고 버튼 좌우 여백을 줄임 */
  & > button {
    padding: 0 8px;
  }
  /* 입력 칸이 좁아지는 폭에서는 글자를 한 단계 줄임 */
  @media (max-width: 420px), (min-width: 900px) and (max-width: 1100px) {
    font-size: var(--fs-xs);
    & > button {
      padding: 0 7px;
      font-size: var(--fs-xs);
    }
  }
  /* 아주 좁은 화면에서는 안내 글만 윗줄로 */
  @media (max-width: 379px) {
    flex-wrap: wrap;
  }
`

const Columns = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  @media (max-width: 899px) {
    gap: 12px;
  }
`

// 고정지출 + 비고정지출 합계 (비고정지출 상자 아래, 두 상자의 합이라 따로 둠)
const GrandTotal = styled.div`
  display: flex;
  flex-wrap: wrap;
  & > small {
    width: 100%;
    color: var(--cocoa);
    font-family: var(--f-num);
    font-size: var(--fs-sm);
    font-weight: 600;
    text-align: right;
  }
  align-items: baseline;
  justify-content: space-between;
  padding: 18px 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  font-size: var(--fs-md);
  font-weight: 800;
  & > b {
    min-width: 0;
    overflow-wrap: anywhere;
    font-family: var(--f-num);
    font-size: var(--fs-h4);
    font-weight: 900;
    text-align: right;
  }
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const Result = styled.div`
  min-width: 0;
`

// '다음에 해 볼 것' 아래: 저장 안 함 안내 (목표를 안 넣었을 때도 보임)
const PrivacyNote = styled.p`
  margin-top: 20px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  text-align: center;
  word-break: keep-all;
`

const Block = styled.section`
  margin-top: 28px;
`

const BlockTitle = styled.h3`
  margin-bottom: 8px;
  font-size: var(--fs-base);
  font-weight: 800;
`

const PLAN_COLOR = { good: 'var(--good)', warn: 'var(--warn)', plain: 'var(--ink-2)' }

const PlanTitle = styled.p`
  color: ${({ $tone }) => PLAN_COLOR[$tone]};
  font-size: var(--fs-h4);
  font-weight: 900;
  line-height: 1.4;
  word-break: keep-all;
`

const PlanNote = styled.p`
  margin-top: 4px;
  color: var(--cocoa);
  font-size: var(--fs-md);
`

// 실천 포인트: 고른 항목 이름과 금액
const PointName = styled.p`
  margin-bottom: 10px;
  overflow-wrap: anywhere;
  font-size: var(--fs-base);
  font-weight: 800;
  & > b {
    margin-left: 6px;
    color: var(--bad);
    font-family: var(--f-num);
    white-space: nowrap;
  }
`

// 월 지출 구성: 원형 그래프(가운데 실수령액) + 범례 + 저축률, 대출 상환 비중
const PART_COLOR = { fixed: 'var(--viz-1)', variable: 'var(--brand-strong)', left: 'var(--good)', short: 'var(--bad)' }
// 남는 돈이 음수면 빨강
const getColorKey = (part) => (part.amount < 0 ? 'short' : part.key)

const Flow = styled.div`
  padding: 24px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
  box-shadow: var(--shadow-1);
`

const FlowChart = styled.div`
  /* 마우스 상자가 이 칸의 폭을 보고 자리를 정함 */
  container-type: inline-size;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  /* 원과 범례 사이: 자리가 남을수록 벌려 원은 왼쪽, 범례는 오른쪽으로 (20~96px) */
  gap: 24px clamp(20px, calc(100% - 490px), 96px);
`

const Donut = styled.div`
  position: relative;
  /* 범례는 두고 원만 조금 오른쪽으로 (자리가 남을 때만, 최대 24px) */
  left: clamp(0px, calc(100% - 520px), 24px);
  width: min(250px, 100%);
  aspect-ratio: 1 / 1;
  flex: none;
  & > svg {
    width: 100%;
    height: 100%;
    /* 고리 모양을 따라 생기는 그림자 (색은 --shadow-pop과 같음). 아래로 많이 밀면 원이 찌그러져 보여 사방에 고르게 둠 */
    filter: drop-shadow(0 1px 8px rgba(33, 28, 24, 0.22));
  }
  & > p {
    position: absolute;
    inset: 0;
    /* 원 전체를 덮으므로 조각 누르기를 가로막지 않게 함 */
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  /* 긴 금액('99억 9999만 9999원')은 구멍 안에서 두 줄로 */
  & > p > b {
    max-width: 130px;
    color: var(--ink);
    font-family: var(--f-num);
    font-size: var(--fs-lg);
    font-weight: 900;
    letter-spacing: -0.015em;
    line-height: 1.25;
    overflow-wrap: anywhere;
    text-align: center;
    word-break: keep-all;
  }
`

// 마우스 상자를 원 아래에 둘 때의 자리
const BELOW_DONUT = `
  top: calc(100% + 4px);
  right: auto;
  bottom: auto;
  left: 50%;
  translate: -50% 0;
`

// 조각에 마우스를 올리면 뜨는 항목 상자: 올린 조각 쪽($isRight, $isBottom) 옆에 둠
// 화면이 한 단(899px 이하)이거나 좁아서 범례가 아래로 가면 옆에 자리가 없어 원 아래
const HoverBox = styled.div`
  position: absolute;
  z-index: 2;
  ${({ $isRight }) => ($isRight ? 'left: 82%;' : 'right: 82%;')}
  ${({ $isBottom }) => ($isBottom ? 'bottom: 0;' : 'top: 0;')}
  /* 이름과 금액이 잘리지 않게 내용만큼 넓어짐 */
  width: max-content;
  min-width: 190px;
  max-width: 280px;
  padding: 12px 14px;
  border-radius: var(--r-sm);
  background: var(--paper);
  box-shadow: var(--shadow-pop);
  /* 상자가 마우스를 가로채 깜빡이지 않게 함 */
  pointer-events: none;
  font-size: var(--fs-sm);
  @media (max-width: 899px) {
    ${BELOW_DONUT}
  }
  /* 원 250 + 간격 20 + 범례 220보다 좁은 칸 */
  @container (max-width: 489px) {
    ${BELOW_DONUT}
  }
  & > b {
    display: block;
    margin-bottom: 6px;
    padding-bottom: 6px;
    border-bottom: 1px solid var(--line);
    font-weight: 900;
  }
  /* 그래도 한 줄에 안 들어가면 금액을 다음 줄로 */
  & li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 8px;
    line-height: 1.8;
  }
  & li > em {
    color: var(--cocoa);
    font-style: normal;
    white-space: nowrap;
  }
  & li > b {
    flex: none;
    margin-left: auto;
    padding-left: 8px;
    font-weight: 800;
    white-space: nowrap;
  }
`

// 항목 상자의 가운뎃점: 줄마다 다른 색 (6가지를 되풀이)
const ITEM_COLORS = ['var(--viz-1)', 'var(--viz-2)', 'var(--good)', 'var(--gold)', 'var(--bad)', 'var(--cocoa)']

const ItemDot = styled.i`
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: var(--r-pill);
  background: ${({ $color }) => $color};
`

// 둘레가 100인 원에 비율만큼 두꺼운 선을 그음
const Slice = styled.circle`
  fill: none;
  stroke: ${({ $part }) => PART_COLOR[$part]};
  stroke-width: 8.4;
  cursor: pointer;
  opacity: ${({ $isDim }) => ($isDim ? 0.4 : 1)};
  transition: opacity 0.15s;
`

// 조각 밑에 까는 흰 고리: 조각 사이 틈으로 그림자가 비쳐 회색으로 보이지 않게 함
const Base = styled.circle`
  fill: none;
  stroke: var(--paper);
  stroke-width: 8.4;
`

// 고리 바깥, 안쪽 가장자리의 흰 테두리 (밝은 느낌)
const Rim = styled.circle`
  fill: none;
  stroke: var(--paper);
  stroke-width: 0.5;
  pointer-events: none;
`

// 조각 안 비율 (그림 좌표 단위 글자 크기). '-1,500%'처럼 길면 작게
const SliceText = styled.text`
  fill: var(--paper);
  font-family: var(--f-num);
  font-size: ${({ $isLong }) => ($isLong ? '2.1px' : '2.7px')};
  font-weight: 800;
  text-anchor: middle;
  dominant-baseline: central;
  pointer-events: none;
`

const Legend = styled.ul`
  /* 금액이 길면 넓어짐 */
  min-width: min(220px, 100%);
  max-width: 100%;
  font-size: var(--fs-base);
  & > li {
    padding: 4px 0;
  }
  & > li + li {
    border-top: 1px solid var(--line);
  }
`

const LegendButton = styled.button`
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 10px 8px;
  border-radius: var(--r-xs);
  text-align: left;
  & > span:nth-child(2) {
    color: var(--ink-2);
    font-weight: 600;
    white-space: nowrap;
  }
  /* 금액은 항상 한 줄 ('99억 9999만 9999원') */
  & > b {
    margin-left: auto;
    color: ${({ $isShort }) => ($isShort ? 'var(--bad)' : 'inherit')};
    font-family: var(--f-num);
    font-size: var(--fs-base);
    font-weight: 900;
    white-space: nowrap;
  }
  @media (max-width: 379px) {
    gap: 6px;
    padding: 10px 4px;
    font-size: var(--fs-sm);
    & > b {
      font-size: var(--fs-sm);
    }
  }
  &:hover,
  &[aria-pressed='true'] {
    background: var(--mist);
  }
`

// 비율의 기준과, 원이나 범례를 누를 수 있다는 안내
const PickHint = styled.p`
  margin-top: 12px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  text-align: left;
  word-break: keep-all;
`

// 안내 문장의 항목 이름을 원 조각과 같은 색으로
const ColorWord = styled.b`
  color: ${({ $part }) => PART_COLOR[$part]};
  font-weight: 900;
`

// 많이 쓰는 곳 카드의 이름 줄: 메달 + 항목 이름
const RankName = styled.dt`
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-wrap: anywhere;
`

// 고른 항목의 카드 위 작은 제목
const DetailTitle = styled.h4`
  margin-top: 12px;
  margin-bottom: -8px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 700;
`

const Dot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: var(--r-pill);
  background: ${({ $part }) => PART_COLOR[$part]};
`

const Ratios = styled.dl`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  margin-top: 16px;
  & > div,
  & > dl {
    padding: 14px 18px;
    border-radius: var(--r-sm);
    background: var(--mist);
  }
  & dt {
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  & dd {
    font-family: var(--f-num);
    font-size: var(--fs-h3);
    font-weight: 900;
  }
  & dd > small {
    margin-left: 8px;
    color: var(--cocoa);
    font-family: var(--f-ui);
    font-size: var(--fs-sm);
    font-weight: 600;
    white-space: nowrap;
  }
`

// 목표를 안 넣었을 때 결과 자리에 보이는 안내
const NeedGoal = styled.p`
  padding: 48px 20px;
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  background: var(--paper);
  color: var(--cocoa);
  font-size: var(--fs-base);
  font-weight: 700;
  text-align: center;
`

const FlowEmpty = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
`

// 다음에 해 볼 것: 다른 화면 바로가기
const Shortcuts = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
`

const Shortcut = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  & b {
    display: block;
    font-size: var(--fs-base);
    font-weight: 800;
  }
  & small {
    color: var(--cocoa);
    font-size: var(--fs-sm);
  }
  &:hover {
    border-color: var(--brand);
  }
`

// 실천 포인트 카드 (시안 .hb-pt): 작은 아이콘 → 작은 제목 → 큰 글 → 설명 한 줄. 카드를 나란히 놓음
const PointGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
  margin-bottom: 10px;
  /* 넓은 화면은 두 칸, 한 칸은 160px (카드가 한 장이어도 같은 크기) */
  @media (min-width: 1000px) {
    grid-template-columns: repeat(2, minmax(0, 160px));
  }
`

const PointItem = styled.li`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  /* 넓은 화면은 정사각형, 휴대폰은 세로로 길어지지 않게 내용 높이 */
  @media (min-width: 1000px) {
    aspect-ratio: 1 / 1;
  }
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  & > small {
    overflow-wrap: anywhere;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  & > b {
    overflow-wrap: anywhere;
    /* 금액이 아닌 꿀팁 글은 시안의 갈색(--warn) */
    color: ${({ $tone }) => ($tone ? `var(--${$tone})` : 'var(--warn)')};
    font-family: var(--f-num);
    font-size: var(--fs-xl);
    font-weight: 900;
    line-height: 1.3;
  }
  & > p {
    /* 설명이 짧아도 세 줄 높이를 잡아 카드끼리 아이콘, 제목 높이를 맞춤 */
    min-height: 4.35em;
    color: var(--ink-2);
    font-size: var(--fs-xs);
    line-height: 1.45;
    word-break: keep-all;
  }
`

const PointIcon = styled.span`
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  margin-bottom: 4px;
  border-radius: var(--r-xs);
  background: var(--mist);
  color: var(--cocoa);
`

// 예시 → 화면 입력값 (항목마다 번호를 붙임)
function createInput(key) {
  const preset = PRESETS[key]
  let id = 0
  return {
    hasLoan: preset.hasLoan,
    income: preset.income,
    goal: preset.goal,
    fixed: preset.fixed.map(([name, amount, lock]) => ({ id: ++id, name, amount, lock })),
    variable: preset.variable.map(([name, amount]) => ({ id: ++id, name, amount })),
  }
}

// 저장된 입력이 있으면 그대로, 없거나 읽을 수 없으면 처음 값
function loadInput() {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY))
    if (Array.isArray(parsed?.fixed) && Array.isArray(parsed?.variable)) return capInput(parsed)
  } catch {
    // 읽을 수 없는 값이면 처음 값을 씀
  }
  return createInput('base')
}

// 원형 그래프 조각: 12시부터 시계 방향. start와 length는 그릴 위치와 길이(둘레 100), (x, y)는 비율을 적을 자리
// 있는 항목은 비율이 작아도 글자가 들어가게 최소 길이로 그리고, 나머지를 그만큼 줄임 (글자의 비율은 실제 값)
const RADIUS = 15.9155
const MIN_SLICE = 9
const toSlices = (parts) => {
  const smallCount = parts.filter((part) => part.width < MIN_SLICE).length
  const largeTotal = sumOf(parts.filter((part) => part.width >= MIN_SLICE).map((part) => part.width))
  const scale = (100 - smallCount * MIN_SLICE) / largeTotal
  const lengths = parts.map((part) => (part.width < MIN_SLICE ? MIN_SLICE : part.width * scale))

  return parts.map((part, index) => {
    const start = sumOf(lengths.slice(0, index))
    const angle = ((start + lengths[index] / 2) / 100) * 2 * Math.PI
    return {
      ...part,
      start,
      length: lengths[index],
      // 음수 비율은 100을 넘을 수 있어 천 단위 쉼표를 넣음
      percentText: `${part.percent.toLocaleString('ko-KR')}%`,
      x: 21 + RADIUS * Math.sin(angle),
      y: 21 - RADIUS * Math.cos(angle),
    }
  })
}

const getNextId = (input) => Math.max(0, ...[...input.fixed, ...input.variable].map((item) => item.id)) + 1

function HabitCheck() {
  const showToast = useUiStore((state) => state.showToast)
  const [input, setInput] = useState(loadInput)
  // 원형 그래프에서 고른 항목: 'left'(처음), 'fixed', 'variable'
  const [picked, setPicked] = useState('left')
  // 마우스를 올려놓은 조각 (없으면 null): 조각이 진해지고 상자가 뜸. 아래 카드는 눌렀을 때 바뀜
  const [hovered, setHovered] = useState(null)
  // 막대에서 고른 비고정지출 항목 (null이면 가장 큰 항목)
  const [pickedItem, setPickedItem] = useState(null)

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(input))
  }, [input])

  const handleChange = (patch) => setInput((prev) => ({ ...prev, ...patch }))

  // group: 'fixed' 또는 'variable'
  const updateItems = (group, update) => setInput((prev) => ({ ...prev, [group]: update(prev[group]) }))

  const handleAmount = (group, id, amount) =>
    updateItems(group, (items) => items.map((item) => (item.id === id ? { ...item, amount } : item)))

  const handleRemove = (group, id) => updateItems(group, (items) => items.filter((item) => item.id !== id))

  const handleAdd = (group, name, amount) =>
    setInput((prev) => ({ ...prev, [group]: [...prev[group], { id: getNextId(prev), name, amount }] }))

  const handlePreset = ({ key, label }) => {
    setInput(createInput(key))
    setPicked('left')
    showToast(key === 'empty' ? '입력값을 비웠어요' : `${label}로 채웠어요. 내 상황에 맞게 고쳐 보세요`)
  }

  // 목표 남는 돈은 1,000원 이상 꼭 입력 (없으면 결과를 보여 주지 않음)
  const goal = toAmount(input.goal)
  const hasGoal = goal >= MIN_AMOUNT
  const fixedTotal = getFixedTotal(input)
  const variableTotal = getVariableTotal(input)
  const goalPlan = getGoalPlan(input)
  const goalMessage = getGoalMessage(goalPlan)
  // 많이 쓰는 비고정지출 (큰 순서 2개까지)
  const topSpending = getTopSpending(input)
  // 실천 포인트를 보여 줄 항목: 고른 항목(금액이 있을 때), 없으면 가장 큰 항목
  const pointItem = input.variable.find((item) => item.id === pickedItem && toAmount(item.amount) > 0) ?? topSpending[0]
  const breakdown = getBreakdown(input)
  const slices = breakdown ? toSlices(breakdown.parts) : []
  // 원 그래프가 새로 나올 때는 남는 돈(초과 지출)을 누른 화면부터: 그래프가 사라지면 고른 항목을 되돌림
  if (picked !== 'left' && !(hasGoal && breakdown)) setPicked('left')
  // 범례: 남는 돈이 딱 0이라 조각이 없어도 '남는 돈' 줄은 남겨 다시 고를 수 있게 함
  const legendRows = slices.some((part) => part.key === 'left')
    ? slices
    : [...slices, { key: 'left', label: '남는 돈', amount: 0 }]
  // 고른 항목이 없어졌으면(금액 0) 남는 돈
  const shownPart = legendRows.some((part) => part.key === picked) ? picked : 'left'
  // 고른 항목의 조각이 없으면 모든 조각을 진하게 둠
  const litPart = [hovered, shownPart].find((key) => slices.some((part) => part.key === key))
  // 조각이 하나면 틈을 두지 않음
  const gap = slices.length > 1 ? 0.5 : 0
  // 마우스를 올린 조각의 상자. 지출 조각은 들어 있는 항목 전체, 남는 돈(초과 지출)은 목표와의 차이
  const hoverPart = slices.find((part) => part.key === hovered)
  const isLeft = hoverPart?.key === 'left'
  const getHoverRows = () => {
    if (!hoverPart) return []
    if (isLeft) {
      const isMet = goalPlan.status === 'met'
      // 목표에 못 미칠 때의 이름: 초과 지출은 '부족한 금액', 남는 돈은 '필요한 금액'
      const shortName = hoverPart.amount < 0 ? '부족한 금액' : '필요한 금액'
      return [
        { id: 'goal', name: '목표 남는 돈', text: formatAmount(goal), color: 'var(--ink-2)' },
        {
          id: 'gap',
          name: isMet ? '여유 금액' : shortName,
          text: isMet ? formatSigned(goalPlan.margin) : formatAmount(goalPlan.shortfall),
          color: isMet ? PART_COLOR.left : PART_COLOR.short,
        },
      ]
    }
    return getPartItems(input, hoverPart.key).map((item, index) => ({
      id: item.id,
      name: item.name,
      text: formatAmount(toAmount(item.amount)),
      color: ITEM_COLORS[index % ITEM_COLORS.length],
    }))
  }
  const hoverRows = getHoverRows()

  return (
    <Layout>
      <Form>
        <Top>
          <LoanField>
            <FormLabel>대출을 갚고 있나요</FormLabel>
            <SegmentedFull>
              <Segmented
                label="대출 여부"
                options={LOAN_OPTIONS}
                value={input.hasLoan}
                onChange={(hasLoan) => handleChange({ hasLoan })}
                isOnPanel
              />
            </SegmentedFull>
          </LoanField>
          <NumberField
            isLabelInside
            label="월 실수령액"
            unit="원"
            hasComma
            showReadable
            formatReadable={formatReadableWon}
            placeholder="0"
            min={MIN_AMOUNT}
            max={MAX_AMOUNT}
            capMessage={AMOUNT_CAP_MESSAGE}
            value={input.income}
            onChange={(income) => handleChange({ income })}
          />
          <NumberField
            isLabelInside
            label="목표 남는 돈"
            unit="원"
            hasComma
            showReadable
            formatReadable={formatReadableWon}
            placeholder="예: 500,000"
            max={MAX_AMOUNT}
            capMessage={AMOUNT_CAP_MESSAGE}
            value={input.goal}
            error={hasGoal ? '' : '목표 남는 돈을 1,000원 이상 입력해 주세요'}
            onChange={(goal) => handleChange({ goal })}
          />
        </Top>
        <Presets>
          <span>처음이라면</span>
          {PRESET_BUTTONS.map((preset) => (
            <Chip key={preset.key} $size="sm" onClick={() => handlePreset(preset)}>
              {preset.label}
            </Chip>
          ))}
        </Presets>

        <Columns>
          <HabitExpenseForm
            title="고정지출"
            note="매달 나가는 돈"
            hint="월세·통신비처럼 항목별로 적어 주세요."
            isFixed
            items={getFixedItems(input)}
            allItems={input.fixed}
            total={fixedTotal}
            isFull={input.fixed.length >= MAX_ITEMS}
            onChangeAmount={(id, amount) => handleAmount('fixed', id, amount)}
            onRemove={(id) => handleRemove('fixed', id)}
            onAdd={(name, amount) => handleAdd('fixed', name, amount)}
          />
          <HabitExpenseForm
            title="비고정지출"
            hint="식비·교통처럼 금액이 달라지는 항목을 적어 주세요."
            items={input.variable}
            allItems={input.variable}
            total={variableTotal}
            isFull={input.variable.length >= MAX_ITEMS}
            onChangeAmount={(id, amount) => handleAmount('variable', id, amount)}
            onRemove={(id) => handleRemove('variable', id)}
            onAdd={(name, amount) => handleAdd('variable', name, amount)}
          />
          <GrandTotal>
            <span>총 지출 합계</span>
            <b>{formatNumber(fixedTotal + variableTotal)}원</b>
            {fixedTotal + variableTotal >= 10000 && <small>{formatReadableWon(fixedTotal + variableTotal)}</small>}
          </GrandTotal>
        </Columns>
      </Form>

      <Result>
        {!hasGoal && <NeedGoal>목표 남는 돈을 1,000원 이상 입력하면 결과를 보여 드려요.</NeedGoal>}
        {hasGoal && (
          <>
        <section>
          <BlockTitle>월 지출 구성</BlockTitle>
          {breakdown ? (
            <Flow>
              <FlowChart>
                <Donut>
                  <svg
                    viewBox="0 0 42 42"
                    role="img"
                    aria-label={slices.map((part) => `${part.label} ${part.percentText}`).join(', ')}
                  >
                    <Base cx="21" cy="21" r={RADIUS} />
                    {/* 원의 선은 3시에서 시작하므로 12시로 돌림 */}
                    <g transform="rotate(-90 21 21)">
                      {slices.map((part) => (
                        <Slice
                          key={part.key}
                          $part={getColorKey(part)}
                          $isDim={Boolean(litPart) && part.key !== litPart}
                          onClick={() => setPicked(part.key)}
                          onPointerEnter={(event) => event.pointerType === 'mouse' && setHovered(part.key)}
                          onPointerLeave={() => setHovered(null)}
                          cx="21"
                          cy="21"
                          r={RADIUS}
                          strokeDasharray={`${part.length - gap} ${100 - part.length + gap}`}
                          strokeDashoffset={-part.start}
                        />
                      ))}
                    </g>
                    {/* 고리 두께(8.4)의 절반만큼 바깥, 안쪽 */}
                    <Rim cx="21" cy="21" r={RADIUS + 4.2} />
                    <Rim cx="21" cy="21" r={RADIUS - 4.2} />
                    {slices.map((part) => (
                      <SliceText key={part.key} x={part.x} y={part.y} $isLong={part.percentText.length > 5}>
                        {part.percentText}
                      </SliceText>
                    ))}
                  </svg>
                  <p>
                    월 실수령액<b>{formatAmount(breakdown.income)}</b>
                  </p>
                  {hoverRows.length > 0 && (
                    <HoverBox role="tooltip" $isRight={hoverPart.x >= 21} $isBottom={hoverPart.y > 21}>
                      <b>
                        {hoverPart.label} {formatAmount(hoverPart.amount)}
                      </b>
                      <ul>
                        {hoverRows.map((row) => (
                          <li key={row.id}>
                            <ItemDot $color={row.color} aria-hidden="true" />
                            <em>{row.name}</em>
                            <b>{row.text}</b>
                          </li>
                        ))}
                      </ul>
                    </HoverBox>
                  )}
                </Donut>
                <Legend>
                  {legendRows.map((part) => (
                    <li key={part.key}>
                      <LegendButton
                        type="button"
                        $isShort={part.amount < 0}
                        aria-pressed={part.key === shownPart}
                        onClick={() => setPicked(part.key)}
                      >
                        <Dot $part={getColorKey(part)} aria-hidden="true" />
                        <span>{part.label}</span>
                        <b>{formatAmount(part.amount)}</b>
                      </LegendButton>
                    </li>
                  ))}
                </Legend>
              </FlowChart>
              {/* 지출이 실수령액보다 많으면 비율의 기준이 달라지므로 문구도 바뀜 */}
              <PickHint>
                {breakdown.over > 0 ? (
                  <>
                    전체 비율은 <ColorWord $part="fixed">고정지출</ColorWord> +{' '}
                    <ColorWord $part="variable">비고정지출</ColorWord>을 더한 비율이에요.
                    <br />
                    <ColorWord $part="short">초과 지출</ColorWord>은 월 실수령액보다 더 쓴 만큼이에요.
                  </>
                ) : (
                  '월 실수령액을 어디에 얼마나 쓰는지 비율로 보여 드려요.'
                )}
                <br />
                원이나 항목을 누르면 자세히 볼 수 있어요.
              </PickHint>
              {shownPart === 'left' && (
                <Ratios as="div">
                  <dl>
                    <dt>목표 남는 돈</dt>
                    <dd>{formatAmount(goal)}</dd>
                  </dl>
                  <div>
                    <PlanTitle $tone={goalMessage.tone}>{goalMessage.title}</PlanTitle>
                    <PlanNote>{goalMessage.note}</PlanNote>
                  </div>
                </Ratios>
              )}
              {shownPart === 'fixed' && (
                <Ratios>
                  <div>
                    <dt>저축률</dt>
                    <dd>
                      {breakdown.save.percent}%<small>매달 {formatAmount(breakdown.save.amount)}</small>
                    </dd>
                  </div>
                  {breakdown.loan && (
                    <div>
                      <dt>대출 상환 비중</dt>
                      <dd>
                        {breakdown.loan.percent}%<small>매달 {formatAmount(breakdown.loan.amount)}</small>
                      </dd>
                    </div>
                  )}
                </Ratios>
              )}
              {shownPart === 'variable' && (
                <>
                  <DetailTitle>많이 쓰고 있어요</DetailTitle>
                  <Ratios>
                    {topSpending.map((item, index) => (
                      <div key={item.id}>
                        <RankName>
                          {/* 대출 랭킹과 같은 금, 은 메달 (CM-20) */}
                          <Medal rank={index + 1} size={30} />
                          {item.name}
                        </RankName>
                        <dd>{formatAmount(item.amount)}</dd>
                      </div>
                    ))}
                  </Ratios>
                </>
              )}
            </Flow>
          ) : (
            <FlowEmpty>월 실수령액을 넣으면 어디에 얼마를 쓰는지 보여 드려요.</FlowEmpty>
          )}
        </section>
        <Block as="div">
          <HabitAdjustList items={input.variable} selectedId={pointItem?.id} onSelect={setPickedItem}>
            {pointItem && (
              <>
                <PointName>
                  {pointItem.name}
                  <b>{formatAmount(toAmount(pointItem.amount))}</b>
                </PointName>
                <PointGrid>
                  {getSavingTips(pointItem).map((tip) => (
                    <PointItem key={tip.title} $tone={tip.tone}>
                      <PointIcon>
                        <Icon name="bulb" size={16} />
                      </PointIcon>
                      <small>{tip.title}</small>
                      <b>{tip.value}</b>
                      <p>{tip.text}</p>
                    </PointItem>
                  ))}
                </PointGrid>
              </>
            )}
          </HabitAdjustList>
        </Block>
        <Block>
          <BlockTitle>다음에 해 볼 것</BlockTitle>
          <Shortcuts>
            {input.hasLoan && (
              <Shortcut to="/calc/change">
                <span>
                  <b>대출 갈아타기 계산기</b>
                  <small>더 낮은 금리로 바꾸면 얼마를 아낄까요</small>
                </span>
                <Icon name="chevron_right" size={16} />
              </Shortcut>
            )}
            <Shortcut to="/diagnosis/credit">
              <span>
                <b>신용 셀프 진단</b>
                <small>질문에 답하고 내 신용 상태를 확인해요</small>
              </span>
              <Icon name="chevron_right" size={16} />
            </Shortcut>
          </Shortcuts>
        </Block>
        {/* TODO(CM-18): [이미지로 저장]은 공통 부품 SaveImageButton(CHORONG-51)이 올라온 뒤 이 자리에 연결한다. */}
          </>
        )}
        <PrivacyNote>
          입력한 정보는 탭을 닫거나 로그아웃하면 사라져요!
          <br />
          따로 기록해두는걸 추천해요.
        </PrivacyNote>
      </Result>
    </Layout>
  )
}

export default HabitCheck
