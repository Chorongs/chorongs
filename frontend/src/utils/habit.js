// 소비 습관 분석 계산 (HB-01~03). 금액 단위는 원. 화면 없는 계산만 하고 서버로 보내지 않는다 (E6)
import { formatNumber } from './format'

// 항목 제한: 고정지출, 비고정지출 각각 20개, 이름 12자
export const MAX_ITEMS = 20
export const MAX_NAME_LENGTH = 12

// 금액 상한 (원). 넘는 숫자는 입력칸에 들어가지 않음
// 모든 입력칸(실수령액, 목표, 지출 항목): 10조원
export const MAX_AMOUNT = 10000000000000
export const AMOUNT_CAP_MESSAGE = '10조원(10,000,000,000,000원)까지 입력할 수 있어요'
// 금액은 1,000원 이상 (소수 없음)
export const MIN_AMOUNT = 1000

const TOP_SPENDING_COUNT = 2

// 같은 이름의 항목이 있는지: 띄어쓰기와 영문 대소문자는 무시
const toNameKey = (name) => name.replace(/\s/g, '').toLowerCase()

export const hasItemName = (items, name) => items.some((item) => toNameKey(item.name) === toNameKey(name))

// 빈 값, 숫자 아님, 1,000원 미만(0, 음수 포함)은 0
export const toAmount = (value) => (Number(value) >= MIN_AMOUNT ? Number(value) : 0)

// 숫자들의 합
export const sumOf = (values) => values.reduce((total, value) => total + value, 0)

const sumAmounts = (items) => sumOf(items.map((item) => toAmount(item.amount)))

// 금액 큰 순서로 놓은 새 목록 (같으면 원래 순서)
export const sortByAmount = (items) => [...items].sort((a, b) => toAmount(b.amount) - toAmount(a.amount))

// 화면과 계산에 쓰는 고정지출: 대출 없음이면 '대출 상환' 줄을 뺌
export const getFixedItems = (input) =>
  input.hasLoan ? input.fixed : input.fixed.filter((item) => item.lock !== 'loan')

export const getFixedTotal = (input) => sumAmounts(getFixedItems(input))

export const getVariableTotal = (input) => sumAmounts(input.variable)

// 이번 달 남는 돈 (모자라면 음수)
export const getLeft = (input) => toAmount(input.income) - getFixedTotal(input) - getVariableTotal(input)

// 저장해 둔 값이 상한을 넘으면 상한으로 맞춤 (빈 값은 그대로)
const capValue = (value) => (Number(value) > MAX_AMOUNT ? MAX_AMOUNT : value)

const capItems = (items) => items.map((item) => ({ ...item, amount: capValue(item.amount) }))

export const capInput = (input) => ({
  ...input,
  income: capValue(input.income),
  goal: capValue(input.goal),
  fixed: capItems(input.fixed),
  variable: capItems(input.variable),
})

// 원 그래프 조각('fixed', 'variable')에 들어 있는 항목: 금액이 있는 것만 큰 순서. 다른 조각(남는 돈)은 빈 목록
export const getPartItems = (input, key) => {
  const items = { fixed: getFixedItems(input), variable: input.variable }[key] ?? []
  return sortByAmount(items).filter((item) => toAmount(item.amount) > 0)
}

// 많이 쓰는 곳: 비고정지출에서 큰 2개. 고정지출은 바로 줄이기 어려워 넣지 않음
// [{ id, name, amount }]
export const getTopSpending = (input) =>
  getPartItems(input, 'variable')
    .slice(0, TOP_SPENDING_COUNT)
    .map((item) => ({ id: item.id, name: item.name, amount: toAmount(item.amount) }))

// 비율(%): 정수로 반올림. 금액이 있는데 0%가 되면 소수 한 자리로 (가장 작게 0.1)
const toPercent = (amount, income) => {
  const percent = (amount / income) * 100
  if (amount === 0 || percent >= 0.5) return Math.round(percent)
  return Math.max(0.1, Math.round(percent * 10) / 10)
}

// 반올림 때문에 비율의 합이 100에서 어긋나면 가장 큰 조각에서 맞춤 (소수 한 자리까지)
const fitTo100 = (parts) => {
  const gap = 100 - sumOf(parts.map((part) => part.percent))
  const largest = parts.reduce((best, part) => (part.amount > best.amount ? part : best), parts[0])
  const fit = (percent) => Math.round((percent + gap) * 10) / 10
  return parts.map((part) => (part === largest ? { ...part, percent: fit(part.percent) } : part))
}

// 월 지출 구성: 고정지출, 비고정지출, 남는 돈(실수령액에서 지출을 뺀 나머지). 비율(%)은 실수령액 기준(합 100)
// 지출이 실수령액보다 많으면 고정지출, 비고정지출 비율은 지출 합계 기준(합 100)이고, 남는 돈은 음수 조각:
// amount는 음수, percent는 실수령액에서 모자란 비율을 음수로 (-100보다 작을 수 있음). over에 넘친 금액
// width는 조각 길이(%, 금액의 크기 기준). 실수령액이 없으면 null, 대출이 없으면 loan은 null
// 저축률, 대출 상환 비중은 실수령액 기준이며 100을 넘겨 보여 주지 않음 (남는 돈의 음수 비율만 예외)
export const getBreakdown = (input) => {
  const income = toAmount(input.income)
  if (income === 0) return null

  const fixed = getFixedTotal(input)
  const variable = getVariableTotal(input)
  const left = getLeft(input)
  const used = [
    { key: 'fixed', label: '고정지출', amount: fixed },
    { key: 'variable', label: '비고정지출', amount: variable },
    { key: 'left', label: '남는 돈', amount: Math.max(left, 0) },
  ].filter((part) => part.amount > 0)
  const total = sumOf(used.map((part) => part.amount))
  const shares = used.length
    ? fitTo100(used.map((part) => ({ ...part, percent: toPercent(part.amount, total) })))
    : []
  // 모자란 돈: 비율 합 100에는 넣지 않고 따로 음수로 붙임
  const short =
    left < 0 ? [{ key: 'left', label: '초과 지출', amount: left, percent: -toPercent(-left, income) }] : []
  const drawTotal = total + Math.max(-left, 0)
  const parts = [...shares, ...short].map((part) => ({ ...part, width: (Math.abs(part.amount) / drawTotal) * 100 }))

  const findShare = (lock) => {
    const amount = sumAmounts(getFixedItems(input).filter((item) => item.lock === lock))
    return { amount, percent: Math.min(100, toPercent(amount, income)) }
  }

  return {
    income,
    parts,
    over: Math.max(-left, 0),
    save: findShare('save'),
    loan: input.hasLoan ? findShare('loan') : null,
  }
}

// 막대 눈금: 가장 큰 금액이 들어가는 끝값과 눈금들. 간격은 1, 2, 5 x 10의 거듭제곱 (5칸 이하, 1원 이상)
export const getAxis = (maxAmount) => {
  const max = Math.max(toAmount(maxAmount), 1)
  const raw = max / 5
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(1, [1, 2, 5, 10].find((unit) => unit * power >= raw) * power)
  const count = Math.ceil(max / step)
  return { max: step * count, ticks: Array.from({ length: count + 1 }, (_, index) => index * step) }
}

// 막대에서 고른 비고정지출 항목에 보여 주는 절약 꿀팁 카드. 항목 이름에 든 낱말로 종류를 고름 (위에서부터 먼저 맞는 것)
// 카드 모양: title(작은 제목), value(큰 글), text(설명 한 줄). tone 'good'은 아끼는 금액
// 금액 예시는 가정한 값 (커피 1잔 5천원, 배달 1번 2만원, 택시 1번 1만원, 구독 1개 1만원). 문장에는 가정을 다 적지 않음
// needs(원)보다 적게 쓰면 그 카드는 뺌
const SAVING_TIPS = [
  // '강아지 밥'이 식비로 잡히지 않게 맨 앞에 둠
  {
    words: ['반려', '강아지', '고양이', '애견', '애묘', '펫', '사료','애완'],
    tips: [
      { title: '사료 묶음 구매', value: '큰 봉지로', text: '먹는 양에 맞는 큰 봉지가 더 저렴할 때가 많아요' },
      { title: '병원비 대비', value: '미리 모으기', text: '매달 조금씩 모아 두면 갑작스런 병원비가 덜 부담돼요' },
    ],
  },
  {
    words: ['커피', '카페'],
    tips: [
      { title: '커피 줄이기', value: '+6만원', tone: 'good', text: '일주일에 커피 3잔 덜 마시면 한 달 약 6만원이 남아요!', needs: 60000 },
      { title: '텀블러 챙기기', value: '할인 받기', text: '텀블러를 챙기면 깎아 주는 곳이 많아요' },
    ],
  },
  {
    words: ['식비', '배달', '외식', '음식', '밥'],
    tips: [
      { title: '배달 줄이기', value: '+8만원', tone: 'good', text: '배달 4번 덜 시키면 한 달 8만원이 남아요!', needs: 80000 },
      { title: '장보기', value: '목록 먼저', text: '살 것만 적어 가도 충동구매가 줄어요' },
    ],
  },
  {
    words: ['교통', '택시', '주유', '차량'],
    tips: [
      { title: '택시 대신 버스', value: '+1만원', tone: 'good', text: '택시 1번 덜 타면 대중교통 4번 탈 수 있어요!', needs: 10000 },
      { title: '교통비 환급', value: '카드 확인', text: 'K-패스로 교통비를 돌려받을 수 있는지 확인해 보세요' },
    ],
  },
  {
    words: ['사치', '여가', '쇼핑', '문화', '취미', '구독', '게임'],
    tips: [
      { title: '구독 정리', value: '1년 +12만원', tone: 'good', text: '구독 하나만 줄여도 12만원 아낄 수 있어요!', needs: 10000 },
      { title: '충동구매 막기', value: '하루 기다리기', text: '하루만 참으면 안 사도 될 게 보여요' },
    ],
  },
]

const COMMON_TIPS = [
  { title: '돌아보기', value: '카드 내역', text: '지난달 아쉬운 지출 하나만 골라 보세요!' },
  { title: '예산 정하기', value: '주간 한도', text: '이번 주 쓸 돈을 정해 두면 덜 쓰게 돼요' },
]

export const getSavingTips = (item) => {
  const group = SAVING_TIPS.find(({ words }) => words.some((word) => item.name.includes(word)))
  return (group?.tips ?? COMMON_TIPS).filter((tip) => toAmount(item.amount) >= (tip.needs ?? 0))
}

// 목표까지 얼마 남았는지. 어디서 아낄지는 정해 주지 않고 사용자가 고름
// status: met(달성), need(아끼면 달성), short(비고정지출을 다 아껴도 모자람)
// 화면은 목표와 월 실수령액이 있을 때만 결과를 보여 줌
export const getGoalPlan = (input) => {
  const goal = toAmount(input.goal)
  const left = getLeft(input)
  if (left >= goal) return { status: 'met', goal, margin: left - goal }

  const shortfall = goal - left
  return { status: shortfall > getVariableTotal(input) ? 'short' : 'need', goal, shortfall }
}

// 조, 억, 만, 원으로 끊어 씀 (입력칸 아래 글, 1억 이상 결과 금액): '10억 3천만원', '9조 40억 4999만원', '45만 5000원'
// 만 자리가 천의 배수면 '3천만'처럼 줄임
const MAN = 10000
const EOK = 100000000
const JO = 1000000000000
export const formatReadableWon = (value) => {
  const jo = Math.floor(value / JO)
  const eok = Math.floor((value % JO) / EOK)
  const man = Math.floor((value % EOK) / MAN)
  const rest = value % MAN
  const manText = man % 1000 === 0 ? `${man / 1000}천만` : `${man}만`
  const parts = [jo && `${jo}조`, eok && `${eok}억`, man && manText, rest && `${rest}`]
  return `${parts.filter(Boolean).join(' ') || 0}원`
}

// 화면의 금액 글 (원 단위 값). 1억 미만은 '455,000원', 1억 이상은 위의 끊어 쓰기
export const formatAmount = (value) => {
  if (value < 0) return `-${formatAmount(-value)}`
  return value < EOK ? `${formatNumber(value)}원` : formatReadableWon(value)
}

// 여유 금액처럼 남는 값을 보여 줄 때의 금액 글: 양수에 '+'를 붙임 ('+460,000원', '-150,000원', '0원')
export const formatSigned = (value) => (value > 0 ? `+${formatAmount(value)}` : formatAmount(value))

const marginText = (margin) => (margin > 0 ? `${formatAmount(margin)} 여유가 있어요` : '목표에 딱 맞아요')

// 목표까지 가는 방법을 화면 글로: { title: 큰 한 문장, note: 아래 작은 글, tone: 'good' | 'warn' | 'plain' }
export const getGoalMessage = (plan) => {
  switch (plan.status) {
    case 'met':
      return { title: '목표를 달성했어요 🎉', note: `줄이지 않아도 돼요. ${marginText(plan.margin)}`, tone: 'good' }
    case 'need':
      return {
        title: `${formatAmount(plan.shortfall)}을 줄여야 해요!`,
        note: '아래 꿀팁에서 아낄 곳을 찾아 보세요.',
        tone: 'plain',
      }
    default:
      return {
        title: `${formatAmount(plan.shortfall)}을 줄여야 해요!`,
        note: '비고정지출을 모두 아껴도 모자라요. 고정지출도 확인해 보세요',
        tone: 'warn',
      }
  }
}
