import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import linkyImg from '../../assets/images/linky.png'
import logoImg from '../../assets/images/logo_main.png'
import useUiStore from '../../store/useUiStore'
import { Button, Chip, EmptyBox, FormField, FormLabel, Panel, SegmentedFull } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import {
  AMOUNT_CAP_MESSAGE,
  capInput,
  formatAmount,
  formatReadableWon,
  formatSigned,
  formatSubWon,
  getBreakdown,
  getCheckTips,
  getFixedItems,
  getFixedTotal,
  getGoalMessage,
  getGoalPlan,
  getInputProblem,
  getNeedAmountText,
  EMPTY_AMOUNT_TEXT,
  getPartShares,
  getSavingTips,
  getTopSpending,
  getVariableCut,
  getVariableTotal,
  toAmount,
  toSlices,
  MAX_AMOUNT,
  MAX_ITEMS,
  MIN_AMOUNT,
  SLICE_RADIUS,
} from '../../utils/habit'
import Medal from '../common/Medal'
import SaveImageButton from '../common/SaveImageButton'
import Icon from '../ui/Icon'
import NumberField from '../ui/NumberField'
import Segmented from '../ui/Segmented'
import HabitAdjustList from './HabitAdjustList'
import HabitExpenseForm from './HabitExpenseForm'

// HB-01 소비 습관 추천 (SCR-10, /diagnosis/habit): 지출을 넣고 [추천받기]를 누르면 계산 (프론트, utils/habit.js)
// 왼쪽 입력: 예시, 대출 있음/없음, 월 수령액, 목표 여유자금 → 고정지출, 비고정지출 (HB-03, 접고 펴기) → [추천받기]
// 오른쪽 결과: 누르기 전에는 안내 글. 총 지출 합계 → 월 지출 구성 → 비고정지출 막대와 절약 포인트 (HB-02) → 바로가기 (좁은 화면은 입력 아래)
// 결과는 누른 순간의 입력(result)으로 그림. 그 뒤 입력을 고치면 결과는 두고 다시 누르라고 알림
// 입력값은 이 탭에만 임시 저장 (sessionStorage 'habitInput', 탭을 닫거나 로그아웃하면 삭제)
// 서버로 보내지 않고 console에 출력하지 않는다 (E6)
const STORAGE_KEY = 'habitInput'

const LOAN_OPTIONS = [
  { value: true, label: '대출 있어요' },
  { value: false, label: '대출 없어요' },
]

// 예시 값 (원): 고정지출 [이름, 금액, 이름 고정 종류], 비고정지출 [이름, 금액]. empty는 처음 값
const PRESETS = {
  rookie: {
    hasLoan: true,
    income: 2500000,
    goal: 300000,
    fixed: [['대출 상환', 200000, 'loan'], ['월세', 450000], ['관리비', 75000], ['통신비', 55000], ['보험', 48000]],
    variable: [['식비', 445000], ['교통', 95000], ['사치·여가', 250000], ['기타', 100000]],
  },
  solo: {
    hasLoan: false,
    income: 1200000,
    goal: 100000,
    fixed: [['대출 상환', '', 'loan'], ['월세', 350000], ['관리비', 45000], ['통신비', 38000]],
    variable: [['식비', 345000], ['교통', 55000], ['사치·여가', 120000], ['기타', 50000]],
  },
  homemaker: {
    hasLoan: true,
    income: 3500000,
    goal: 500000,
    fixed: [['대출 상환', 700000, 'loan'], ['관리비', 200000], ['통신비', 90000], ['보험', 250000], ['교육비', 400000]],
    variable: [['식비', 800000], ['생활용품', 200000], ['교통', 150000]],
  },
  empty: {
    hasLoan: false,
    income: '',
    goal: '',
    fixed: [['대출 상환', '', 'loan']],
    variable: [],
  },
}

const PRESET_BUTTONS = [
  { key: 'rookie', label: '사회초년생 예시' },
  { key: 'solo', label: '자취생 예시' },
  { key: 'homemaker', label: '주부 예시' },
]

// [추천받기] 전에 결과 자리에 보이는 안내
const GUIDE_TEXT = '작성한 지출 내역을 바탕으로 소비 습관을 분석하고, 목표 여유자금에 맞는 개선점을 알려드려요.'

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

// 입력 판 (팀 UI 시안): 입력칸 높이 48, 흐린 안내 글자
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
    font-weight: 400;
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
  /* 두 입력칸의 이름 폭을 맞춤 ('목표 여유자금'이 가장 긺) */
  & div:has(> input) > label {
    min-width: 112px;
  }
  /* 아주 좁은 휴대폰: 100억원(10,000,000,000)이 잘리지 않게 이름 칸 여백과 숫자를 줄임 */
  @media (max-width: 379px) {
    & div:has(> input) > label {
      min-width: 96px;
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

// 월 수령액이 빈칸일 때 칸 바로 아래 안내
const IncomeHint = styled.p`
  margin-top: -6px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  word-break: keep-all;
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

const Boxes = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  @media (max-width: 899px) {
    gap: 12px;
  }
`

// 고정지출 + 비고정지출 합계 (결과 맨 위)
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
  margin-bottom: 28px;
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
  /* [추천받기] 뒤 이 자리로 옮길 때 위 메뉴에 가리지 않게 함 */
  scroll-margin-top: 88px;
`

// 저장용 화면: 눈에 안 보이게 화면 밖에 그려 두고 [미리보기], [PDF로 저장]이 ReportSheet를 담음
// ReportSheet 바로 아래 요소 하나가 PDF의 한 구역 (구역 중간에서는 쪽을 자르지 않음)
// fixed라서 화면의 스크롤 길이에 영향이 없음
const Offscreen = styled.div`
  position: fixed;
  top: 0;
  left: -10000px;
`

const ReportSheet = styled.div`
  width: 760px;
  padding: 20px;
`

// PDF 첫 쪽 머리: 캐릭터 링키 | 캐링 로고로 시작하는 문구
const ReportHeader = styled.header`
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
  & > img {
    display: block;
    flex: none;
    height: 140px;
  }
  & > h2 {
    color: var(--cocoa);
    font-size: var(--fs-h4);
    font-weight: 800;
    white-space: nowrap;
  }
  & > h2 > img {
    height: 52px;
    margin-right: 8px;
    vertical-align: middle;
  }
`

// 저장용 화면의 항목별 절약 포인트 한 칸
const ReportCard = styled.div`
  margin-top: 12px;
  padding: 16px 18px 6px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
`

// 저장용 화면의 지출 항목: 고정지출 | 비고정지출
const ItemColumns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
`

const ItemColumn = styled.div`
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  font-size: var(--fs-sm);
  & > h4 {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--line);
    font-size: var(--fs-base);
    font-weight: 800;
  }
  & li {
    display: flex;
    align-items: center;
    gap: 8px;
    line-height: 2;
  }
  & li > em {
    color: var(--cocoa);
    font-style: normal;
  }
  & li > em > small {
    margin-left: 6px;
    color: var(--muted);
    font-size: var(--fs-xs);
  }
  & li > b {
    margin-left: auto;
    font-weight: 800;
    white-space: nowrap;
  }
`

// [미리보기] [PDF로 저장] 버튼 줄
const SaveRow = styled.div`
  display: flex;
  justify-content: center;
  margin-top: 28px;
`

// 결과가 나온 뒤 입력을 고쳤을 때
const StaleNote = styled.p`
  margin-bottom: 16px;
  padding: 14px 18px;
  border: 1px solid var(--warn);
  border-radius: var(--r-md);
  background: var(--paper);
  color: var(--warn);
  font-size: var(--fs-base);
  font-weight: 800;
  text-align: center;
  word-break: keep-all;
`

// 결과 칸 맨 아래: 입력값이 사라질 수 있다는 안내 (결과가 없을 때도 보임)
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
  margin-bottom: 20px;
  font-size: var(--fs-h4);
  font-weight: 800;
`

const PLAN_COLOR = { good: 'var(--good)', warn: 'var(--warn)', plain: 'var(--ink-2)' }

// 카드 안 글: 왼쪽 정렬, 세로로만 가운데 (목표 문구, 대출 상환 비중, 10% 줄이면)
const MiddleBox = styled.div`
  display: flex;
  flex-direction: column;
  justify-content: center;
`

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

// 절약 포인트: 고른 항목 이름과 금액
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

// 월 지출 구성: 원형 그래프(가운데 수령액) + 범례 + 누른 항목의 카드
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
  /* 원 구멍보다 긴 금액은 두 줄로 */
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
  /* 10억원 이상('10,000,000,000원')은 글자를 줄여 한 줄로 */
  & > p > b[data-long] {
    font-size: var(--fs-sm);
  }
  & > p > small {
    max-width: 130px;
    font-size: var(--fs-sm);
    font-weight: 600;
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
  /* 이름과 금액이 잘리지 않게 내용만큼 넓어짐 (긴 이름과 '10,000,000,000원'도 한 줄. 좁은 화면에서는 화면 안까지만) */
  width: max-content;
  min-width: 190px;
  max-width: min(400px, calc(100vw - 24px));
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
  /* 옆에 두면 칸 밖으로 나가는 좁은 칸: 가장 긴 이름과 금액의 상자(약 360px)가 원 옆에 들어가려면 칸이 600px쯤 필요 */
  @container (max-width: 599px) {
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
  /* 항목 이름 옆의 그 지출 안 비율 */
  & li > em > small {
    margin-left: 5px;
    color: var(--muted);
    font-size: var(--fs-xs);
    font-weight: 700;
  }
  & li > b {
    flex: none;
    margin-left: auto;
    padding-left: 8px;
    font-weight: 800;
    white-space: nowrap;
  }
  /* 휴대폰 폭: 안쪽 여백을 줄여 가장 긴 이름과 금액도 한 줄에 */
  @media (max-width: 599px) {
    padding: 12px 10px;
    & li {
      column-gap: 6px;
    }
    & li > b {
      padding-left: 4px;
    }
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
  /* 금액이 길면 다음 줄로 */
  flex-wrap: wrap;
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
  /* 금액은 항상 한 줄 ('10,000,000,000원'), 그 아래에 읽기 쉬운 금액 */
  & > b {
    margin-left: auto;
    color: ${({ $isShort }) => ($isShort ? 'var(--bad)' : 'inherit')};
    font-family: var(--f-num);
    font-size: var(--fs-base);
    font-weight: 900;
    text-align: right;
    white-space: nowrap;
  }
  & > b > small {
    display: block;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 600;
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

// 비고정지출 1위 카드의 제목: 다른 카드 제목보다 한 단계 작게
const SmallTitle = styled.dt`
  && {
    font-size: var(--fs-xs);
  }
`

// 많이 쓰는 곳 카드의 이름 줄: 메달 + 항목 이름
const RankName = styled.dt`
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-wrap: anywhere;
  /* 항목 이름은 카드 제목보다 크게 */
  && {
    color: var(--ink);
    font-size: var(--fs-xl);
    font-weight: 900;
  }
  /* 메달 그림의 왼쪽 빈 곳(약 5px)만큼 당겨 제목, 금액과 왼쪽 끝을 맞춤 */
  & > svg {
    margin-left: -5px;
  }
`

const Dot = styled.span`
  width: 10px;
  height: 10px;
  border-radius: var(--r-pill);
  background: ${({ $part }) => PART_COLOR[$part]};
`

const CardRow = styled.dl`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  margin-top: 16px;
  & > div:only-child {
    grid-column: 1 / -1;
  }
  /* 아주 좁은 화면에서는 금액이 끊기지 않게 한 칸씩 */
  @media (max-width: 379px) {
    grid-template-columns: minmax(0, 1fr);
  }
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

// 고정지출 카드 줄: [비중 | 점검할 일]. 휴대폰에서는 위아래로
const FixedRow = styled(CardRow)`
  @media (max-width: 599px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

// 점검할 일 상자: 항목 이름 + 확인할 일. 좁으면 글이 이름 아래로
const CheckBox = styled.div`
  && dd {
    display: flex;
    flex-wrap: wrap;
    column-gap: 8px;
    margin-top: 6px;
    color: var(--ink-2);
    font-family: var(--f-ui);
    font-size: var(--fs-sm);
    font-weight: 400;
    line-height: 1.5;
    word-break: keep-all;
  }
  && dd > b {
    width: 64px;
    overflow-wrap: anywhere;
    font-weight: 800;
  }
  && dd > span {
    flex: 1 1 150px;
  }
`

// 클릭 카드의 금액 아래에 읽기 쉬운 금액 ('30만원'). 합계 아래 글자와 같은 모양
const ReadableAmount = styled.dd`
  && {
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 600;
  }
`

// 결과가 없을 때 그 자리에 보이는 안내 (공통 빈 상태 상자)
const Notice = styled(EmptyBox)`
  line-height: 1.7;
  word-break: keep-all;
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

// 절약 포인트 카드: 작은 아이콘 → 작은 제목 → 큰 글 → 설명 한 줄
// 크기는 원 그래프를 눌렀을 때의 카드(CardRow)와 같게: 두 칸, 카드가 하나면 한 줄 전체, 아주 좁으면 한 칸씩
const PointGrid = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
  margin-bottom: 10px;
  & > li:only-child {
    grid-column: 1 / -1;
  }
  @media (max-width: 379px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const PointItem = styled.li`
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
  padding: 14px 18px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  background: var(--paper);
  & > small {
    overflow-wrap: anywhere;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  & > b {
    overflow-wrap: anywhere;
    /* 금액이 아닌 꿀팁 글은 갈색(--warn) */
    color: ${({ $tone }) => ($tone ? `var(--${$tone})` : 'var(--warn)')};
    font-family: var(--f-num);
    font-size: var(--fs-xl);
    font-weight: 900;
    line-height: 1.3;
  }
  & > p {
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
    if (Array.isArray(parsed?.fixed) && Array.isArray(parsed?.variable)) {
      // 이름 고정은 대출 상환만 (예전에 저장한 '저축' 줄은 보통 항목으로)
      const fixed = parsed.fixed.map((item) => (item.lock === 'loan' ? item : { ...item, lock: undefined }))
      return capInput({ ...parsed, fixed })
    }
  } catch {
    // 읽을 수 없는 값이면 처음 값을 씀
  }
  return createInput('empty')
}

const getNextId = (input) => Math.max(0, ...[...input.fixed, ...input.variable].map((item) => item.id)) + 1

// 원 그래프와 가운데 수령액. getSliceProps: 조각에 줄 누르기, 마우스 올리기 (저장용은 없음)
function ChartCircle({ slices, income, getSliceProps, children }) {
  // 조각이 하나면 틈을 두지 않음
  const gap = slices.length > 1 ? 0.5 : 0
  return (
    <Donut>
      <svg
        viewBox="0 0 42 42"
        role="img"
        aria-label={slices.map((part) => `${part.label} ${part.percentText}`).join(', ')}
      >
        <Base cx="21" cy="21" r={SLICE_RADIUS} />
        {/* 원의 선은 3시에서 시작하므로 12시로 돌림 */}
        <g transform="rotate(-90 21 21)">
          {slices.map((part) => (
            <Slice
              key={part.key}
              $part={getColorKey(part)}
              {...getSliceProps?.(part)}
              cx="21"
              cy="21"
              r={SLICE_RADIUS}
              strokeDasharray={`${part.length - gap} ${100 - part.length + gap}`}
              strokeDashoffset={-part.start}
            />
          ))}
        </g>
        {/* 고리 두께(8.4)의 절반만큼 바깥, 안쪽 */}
        <Rim cx="21" cy="21" r={SLICE_RADIUS + 4.2} />
        <Rim cx="21" cy="21" r={SLICE_RADIUS - 4.2} />
        {slices.map((part) => (
          <SliceText key={part.key} x={part.x} y={part.y} $isLong={part.percentText.length > 5}>
            {part.percentText}
          </SliceText>
        ))}
      </svg>
      <p>
        월 수령액<b data-long={income >= 1000000000 || undefined}>{formatNumber(income)}원</b>
        <small>{formatSubWon(income)}</small>
      </p>
      {children}
    </Donut>
  )
}

// 원 옆 목록 한 줄의 내용
function LegendText({ part }) {
  return (
    <>
      <Dot $part={getColorKey(part)} aria-hidden="true" />
      <span>{part.label}</span>
      <b>
        {formatNumber(part.amount)}원
        <small>{formatSubWon(part.amount)}</small>
      </b>
    </>
  )
}

// 지출이 수령액보다 많으면 비율의 기준이 달라지므로 문구도 바뀜
function RatioNote({ isOver }) {
  if (!isOver) return '월 수령액을 어디에 얼마나 쓰는지 비율로 보여 드려요.'
  return (
    <>
      전체 비율은 <ColorWord $part="fixed">고정지출</ColorWord> + <ColorWord $part="variable">비고정지출</ColorWord>을 더한
      비율이에요.
      <br />
      <ColorWord $part="short">초과 지출</ColorWord>은 월 수령액보다 더 쓴 만큼이에요.
    </>
  )
}

// 남는 돈 카드: 목표 여유자금과 목표 문구
function GoalCards({ goal, message }) {
  return (
    <CardRow as="div">
      <dl>
        <dt>목표 여유자금</dt>
        <dd>{formatNumber(goal)}원</dd>
        <ReadableAmount>{formatSubWon(goal)}</ReadableAmount>
      </dl>
      <MiddleBox>
        <PlanTitle $tone={message.tone}>{message.title}</PlanTitle>
        <PlanNote>{message.note}</PlanNote>
      </MiddleBox>
    </CardRow>
  )
}

// 고정지출 카드: 비중과 점검할 일
function FixedCards({ breakdown, checkTips }) {
  const share = breakdown.loan ?? breakdown.fixed
  return (
    <FixedRow>
      <MiddleBox>
        <dt>{breakdown.loan ? '대출 상환 비중' : '월 수령액 중 고정지출 비율'}</dt>
        <dd>
          {share.percent}%<small>매달 {formatAmount(share.amount)}</small>
        </dd>
      </MiddleBox>
      <CheckBox>
        <dt>점검해 보세요</dt>
        {checkTips.map((tip) => (
          <dd key={tip.id}>
            <b>{tip.name}</b>
            <span>{tip.text}</span>
          </dd>
        ))}
      </CheckBox>
    </FixedRow>
  )
}

// 비고정지출 카드: 가장 많이 쓰는 곳과 10% 줄이면
function VariableCards({ topSpending, cut }) {
  return (
    <CardRow>
      {topSpending && (
        <div>
          <SmallTitle>많이 쓰고 있어요</SmallTitle>
          <RankName>
            {/* 대출 랭킹과 같은 금메달 (CM-20) */}
            <Medal rank={1} size={30} />
            {topSpending.name}
          </RankName>
          <dd>{formatNumber(topSpending.amount)}원</dd>
          <ReadableAmount>{formatSubWon(topSpending.amount)}</ReadableAmount>
        </div>
      )}
      <MiddleBox>
        <dt>비고정지출에서 10% 줄이면</dt>
        <dd>{formatNumber(cut)}원</dd>
        <ReadableAmount>{formatSubWon(cut)}</ReadableAmount>
      </MiddleBox>
    </CardRow>
  )
}

// 한 항목의 절약 포인트 카드
function SavingPoint({ item }) {
  return (
    <>
      <PointName>
        {item.name}
        <b>{formatAmount(toAmount(item.amount))}</b>
      </PointName>
      <PointGrid>
        {getSavingTips(item).map((tip) => (
          <PointItem key={tip.value} $tone={tip.tone}>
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
  )
}

// 저장용 화면(PDF): 화면에서 마우스를 올리거나 눌러야 보이는 것까지 모두 펼쳐서 담음
// 머리(링키, 문구, 첫 쪽만) → 총 지출 합계 → 원 그래프 → 지출 항목 → 남는 돈, 고정지출, 비고정지출 카드 → 항목별 절약 포인트(모든 비고정지출)
function Report({ reportRef, data, breakdown, slices, legendRows }) {
  const totalSpend = getFixedTotal(data) + getVariableTotal(data)
  const groups = [
    { key: 'fixed', title: '고정지출', total: getFixedTotal(data) },
    { key: 'variable', title: '비고정지출', total: getVariableTotal(data) },
  ].filter((group) => group.total > 0)
  const spendItems = getPartShares(data, 'variable')

  return (
    <Offscreen aria-hidden="true" inert>
      <ReportSheet ref={reportRef}>
        <ReportHeader>
          <img src={linkyImg} alt="링키" />
          <h2>
            <img src={logoImg} alt="캐링" />
            내 소비 습관을 분석하고 스마트하게 관리하세요
          </h2>
        </ReportHeader>

        <GrandTotal>
          <span>총 지출 합계</span>
          <b>{formatNumber(totalSpend)}원</b>
          <small>{formatSubWon(totalSpend)}</small>
        </GrandTotal>

        <section>
          <BlockTitle>월 지출 구성</BlockTitle>
          <Flow>
            <FlowChart>
              <ChartCircle slices={slices} income={breakdown.income} />
              <Legend>
                {legendRows.map((part) => (
                  <li key={part.key}>
                    <LegendButton as="div" $isShort={part.amount < 0}>
                      <LegendText part={part} />
                    </LegendButton>
                  </li>
                ))}
              </Legend>
            </FlowChart>
            {breakdown.over > 0 && (
              <PickHint>
                <RatioNote isOver />
              </PickHint>
            )}
          </Flow>
        </section>

        <Block>
          <BlockTitle>지출 항목</BlockTitle>
          <ItemColumns>
            {groups.map((group) => (
              <ItemColumn key={group.key}>
                <h4>
                  <span>{group.title}</span>
                  <span>{formatAmount(group.total)}</span>
                </h4>
                <ul>
                  {getPartShares(data, group.key).map((item, index) => (
                    <li key={item.id}>
                      <ItemDot $color={ITEM_COLORS[index % ITEM_COLORS.length]} />
                      <em>
                        {item.name}
                        <small>{item.percent}%</small>
                      </em>
                      <b>{formatAmount(item.amount)}</b>
                    </li>
                  ))}
                </ul>
              </ItemColumn>
            ))}
          </ItemColumns>
        </Block>

        <Block>
          <BlockTitle>{breakdown.over > 0 ? '초과 지출' : '남는 돈'}</BlockTitle>
          <GoalCards goal={toAmount(data.goal)} message={getGoalMessage(getGoalPlan(data))} />
        </Block>
        {getFixedTotal(data) > 0 && (
          <Block>
            <BlockTitle>고정지출</BlockTitle>
            <FixedCards breakdown={breakdown} checkTips={getCheckTips(data)} />
          </Block>
        )}
        {spendItems.length > 0 && (
          <>
            <Block>
              <BlockTitle>비고정지출</BlockTitle>
              <VariableCards topSpending={getTopSpending(data)} cut={getVariableCut(data)} />
            </Block>
            <Block>
              <HabitAdjustList items={data.variable} isReport />
            </Block>
            {spendItems.map((item) => (
              <ReportCard key={item.id}>
                <SavingPoint item={item} />
              </ReportCard>
            ))}
          </>
        )}
      </ReportSheet>
    </Offscreen>
  )
}

function HabitCheck() {
  const showToast = useUiStore((state) => state.showToast)
  const [input, setInput] = useState(loadInput)
  // 고정지출, 비고정지출 상자를 폈는지. 처음에는 접어 둠
  const [openBoxes, setOpenBoxes] = useState({ fixed: false, variable: false })
  // [추천받기]를 누른 순간의 입력 (없으면 안내 글)
  const [result, setResult] = useState(null)
  // 필수 칸이 빈 채로 [추천받기]를 눌렀는지: 그때만 빈 칸을 빨갛게 표시
  const [hasTried, setHasTried] = useState(false)
  const resultRef = useRef(null)
  const reportRef = useRef(null)
  // 원형 그래프에서 고른 항목: 'left'(처음), 'fixed', 'variable'
  const [picked, setPicked] = useState('left')
  // 마우스를 올려놓은 조각 (없으면 null): 조각이 진해지고 상자가 뜸. 아래 카드는 눌렀을 때 바뀜
  const [hovered, setHovered] = useState(null)
  // 막대에서 고른 비고정지출 항목 (null이면 가장 큰 항목)
  const [pickedItem, setPickedItem] = useState(null)

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(input))
    } catch {
      // 브라우저가 저장을 막았거나 가득 찬 경우: 저장만 건너뛰고 화면은 그대로 씀 (새로고침하면 입력이 사라짐)
    }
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
    setOpenBoxes({ fixed: true, variable: true })
    setHasTried(false)
    showToast(`${label}로 채웠어요. 추천받기를 눌러 주세요`)
  }

  // 대출 여부를 바꾸면 고정지출은 접어 둠 (대출 있어요면 상자가 늘 펴짐)
  const handleLoan = (hasLoan) => {
    handleChange({ hasLoan })
    setOpenBoxes((prev) => ({ ...prev, fixed: false }))
  }

  const toggleBox = (group) => setOpenBoxes((prev) => ({ ...prev, [group]: !prev[group] }))

  // [모두 지우기]: 대출 상환 줄은 남기고 금액만 비움
  const handleClear = (group, title) => {
    updateItems(group, (items) =>
      items.filter((item) => item.lock === 'loan').map((item) => ({ ...item, amount: '' })),
    )
    showToast(`${title} 항목을 모두 지웠어요`)
  }

  // [추천받기]를 막는 이유 (없으면 null). 누른 뒤에만 화면에 보임
  const problem = getInputProblem(input)
  const shownProblem = hasTried ? problem : null
  const getError = (key) => {
    if (key === 'goal' && shownProblem?.type === 'goal') return shownProblem.text
    const field = shownProblem?.fields?.find((item) => item.key === key)
    if (!field) return ''
    return field.isBlank ? EMPTY_AMOUNT_TEXT : getNeedAmountText(field.name)
  }

  const handleRecommend = () => {
    if (problem) {
      setHasTried(true)
      setResult(null)
      // 1,000원 미만 항목이 접힌 상자에 있으면 펴서 보여 줌
      problem.groups?.forEach((group) => setOpenBoxes((prev) => ({ ...prev, [group]: true })))
      showToast(problem.text)
      return
    }
    setHasTried(false)
    setResult(input)
    // 새 결과는 남는 돈(초과 지출)을 누른 화면, 가장 큰 항목부터
    setPicked('left')
    setHovered(null)
    setPickedItem(null)
    resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // 아래 계산은 [추천받기]를 누른 순간의 입력으로 함
  const data = result ?? input
  const isStale = result !== null && JSON.stringify(result) !== JSON.stringify(input)
  const goal = toAmount(data.goal)
  const totalSpend = getFixedTotal(data) + getVariableTotal(data)
  const goalPlan = getGoalPlan(data)
  const goalMessage = getGoalMessage(goalPlan)
  // 가장 많이 쓰는 비고정지출 항목 (없으면 undefined)
  const topSpending = getTopSpending(data)
  // 절약 포인트를 보여 줄 항목: 고른 항목(금액이 있을 때), 없으면 가장 큰 항목
  const pointItem = data.variable.find((item) => item.id === pickedItem && toAmount(item.amount) > 0) ?? topSpending
  const breakdown = getBreakdown(data)
  const slices = breakdown ? toSlices(breakdown.parts) : []
  // 범례: 남는 돈이 딱 0이라 조각이 없어도 '남는 돈' 줄은 남겨 다시 고를 수 있게 함
  const legendRows = slices.some((part) => part.key === 'left')
    ? slices
    : [...slices, { key: 'left', label: '남는 돈', amount: 0 }]
  // 고른 항목이 없어졌으면(금액 0) 남는 돈
  const shownPart = legendRows.some((part) => part.key === picked) ? picked : 'left'
  // 고른 항목의 조각이 없으면 모든 조각을 진하게 둠
  const litPart = [hovered, shownPart].find((key) => slices.some((part) => part.key === key))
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
        { id: 'goal', name: '목표 여유자금', text: formatAmount(goal), color: 'var(--ink-2)' },
        {
          id: 'gap',
          name: isMet ? '여유 금액' : shortName,
          text: isMet ? formatSigned(goalPlan.margin) : formatAmount(goalPlan.shortfall),
          color: isMet ? PART_COLOR.left : PART_COLOR.short,
        },
      ]
    }
    return getPartShares(data, hoverPart.key).map((item, index) => ({
      id: item.id,
      name: item.name,
      share: `${item.percent}%`,
      text: formatAmount(item.amount),
      color: ITEM_COLORS[index % ITEM_COLORS.length],
    }))
  }
  const hoverRows = getHoverRows()

  return (
    <Layout>
      <Form>
        <Presets>
          <span>처음이라면</span>
          {PRESET_BUTTONS.map((preset) => (
            <Chip key={preset.key} $size="sm" onClick={() => handlePreset(preset)}>
              {preset.label}
            </Chip>
          ))}
        </Presets>

        <Top>
          <LoanField>
            <FormLabel>대출을 갚고 있나요</FormLabel>
            <SegmentedFull>
              <Segmented
                label="대출 여부"
                options={LOAN_OPTIONS}
                value={input.hasLoan}
                onChange={handleLoan}
                isOnPanel
              />
            </SegmentedFull>
          </LoanField>
          <NumberField
            isLabelInside
            label="월 수령액"
            unit="원"
            hasComma
            showReadable
            formatReadable={formatReadableWon}
            placeholder="0"
            min={MIN_AMOUNT}
            max={MAX_AMOUNT}
            capMessage={AMOUNT_CAP_MESSAGE}
            value={input.income}
            error={getError('income')}
            onChange={(income) => handleChange({ income })}
          />
          {input.income === '' && <IncomeHint>수입이 없다면 한 달 생활비(용돈)를 적어 보세요.</IncomeHint>}
          <NumberField
            isLabelInside
            label="목표 여유자금"
            unit="원"
            hasComma
            showReadable
            formatReadable={formatReadableWon}
            placeholder="0"
            min={MIN_AMOUNT}
            max={MAX_AMOUNT}
            capMessage={AMOUNT_CAP_MESSAGE}
            value={input.goal}
            error={getError('goal')}
            onChange={(goal) => handleChange({ goal })}
          />
        </Top>

        <Boxes>
          <HabitExpenseForm
            title="고정지출"
            note="매달 나가는 돈"
            hint="월세·통신비처럼 항목별로 적어 주세요."
            isFixed
            items={getFixedItems(input)}
            allItems={input.fixed}
            total={getFixedTotal(input)}
            isFull={getFixedItems(input).length >= MAX_ITEMS}
            isOpen={openBoxes.fixed}
            loanError={getError('loan')}
            isChecked={hasTried}
            onToggle={() => toggleBox('fixed')}
            onChangeAmount={(id, amount) => handleAmount('fixed', id, amount)}
            onRemove={(id) => handleRemove('fixed', id)}
            onAdd={(name, amount) => handleAdd('fixed', name, amount)}
            onClear={() => handleClear('fixed', '고정지출')}
          />
          <HabitExpenseForm
            title="비고정지출"
            hint="식비·교통처럼 금액이 달라지는 항목을 적어 주세요."
            items={input.variable}
            allItems={input.variable}
            total={getVariableTotal(input)}
            isFull={input.variable.length >= MAX_ITEMS}
            isOpen={openBoxes.variable}
            isChecked={hasTried}
            onToggle={() => toggleBox('variable')}
            onChangeAmount={(id, amount) => handleAmount('variable', id, amount)}
            onRemove={(id) => handleRemove('variable', id)}
            onAdd={(name, amount) => handleAdd('variable', name, amount)}
            onClear={() => handleClear('variable', '비고정지출')}
          />
        </Boxes>

        <Button onClick={handleRecommend}>
          추천받기
        </Button>
      </Form>

      <Result ref={resultRef}>
        {!result && <Notice>{shownProblem?.text ?? GUIDE_TEXT}</Notice>}
        {result && (
          <>
            {isStale && <StaleNote role="status">입력이 바뀌었어요. 추천받기를 다시 눌러 주세요.</StaleNote>}
            <GrandTotal>
              <span>총 지출 합계</span>
              <b>{formatNumber(totalSpend)}원</b>
              <small>{formatSubWon(totalSpend)}</small>
            </GrandTotal>
            <section>
              <BlockTitle>월 지출 구성</BlockTitle>
              <Flow>
                <FlowChart>
                  <ChartCircle
                    slices={slices}
                    income={breakdown.income}
                    getSliceProps={(part) => ({
                      $isDim: Boolean(litPart) && part.key !== litPart,
                      onClick: () => setPicked(part.key),
                      onPointerEnter: (event) => event.pointerType === 'mouse' && setHovered(part.key),
                      onPointerLeave: () => setHovered(null),
                    })}
                  >
                    {hoverRows.length > 0 && (
                      <HoverBox role="tooltip" $isRight={hoverPart.x >= 21} $isBottom={hoverPart.y > 21}>
                        <b>
                          {hoverPart.label} {formatAmount(hoverPart.amount)}
                        </b>
                        <ul>
                          {hoverRows.map((row) => (
                            <li key={row.id}>
                              <ItemDot $color={row.color} aria-hidden="true" />
                              <em>
                                {row.name}
                                {row.share && <small>{row.share}</small>}
                              </em>
                              <b>{row.text}</b>
                            </li>
                          ))}
                        </ul>
                      </HoverBox>
                    )}
                  </ChartCircle>
                  <Legend>
                    {legendRows.map((part) => (
                      <li key={part.key}>
                        <LegendButton
                          type="button"
                          $isShort={part.amount < 0}
                          aria-pressed={part.key === shownPart}
                          onClick={() => setPicked(part.key)}
                        >
                          <LegendText part={part} />
                        </LegendButton>
                      </li>
                    ))}
                  </Legend>
                </FlowChart>
                <PickHint>
                  <RatioNote isOver={breakdown.over > 0} />
                  <br />
                  원이나 항목을 누르면 자세히 볼 수 있어요.
                </PickHint>
                {shownPart === 'left' && <GoalCards goal={goal} message={goalMessage} />}
                {shownPart === 'fixed' && <FixedCards breakdown={breakdown} checkTips={getCheckTips(data)} />}
                {shownPart === 'variable' && <VariableCards topSpending={topSpending} cut={getVariableCut(data)} />}
              </Flow>
            </section>
            <Block as="div">
              <HabitAdjustList items={data.variable} selectedId={pointItem?.id} onSelect={setPickedItem}>
                {pointItem && <SavingPoint item={pointItem} />}
              </HabitAdjustList>
            </Block>
            <Block>
              <BlockTitle>다음에 해 볼 것</BlockTitle>
              <Shortcuts>
                {data.hasLoan && (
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
            <SaveRow>
              <SaveImageButton targetRef={reportRef} fileName="캐링_소비습관" format="pdf" />
            </SaveRow>
            <Report
              reportRef={reportRef}
              data={data}
              breakdown={breakdown}
              slices={slices}
              legendRows={legendRows}
            />
          </>
        )}
        <PrivacyNote>
          입력한 정보는 탭을 닫거나 로그아웃하면 사라져요.
          <br />
          [PDF로 저장] 을 눌러 저장하세요.
        </PrivacyNote>
      </Result>
    </Layout>
  )
}

export default HabitCheck
