// 소비 습관 추천 계산 (HB-01~03). 금액 단위는 원. 화면 없는 계산만 하고 서버로 보내지 않는다 (E6)
import { formatNumber } from './format'

// 항목 제한: 고정지출, 비고정지출 각각 20개, 이름 12자
export const MAX_ITEMS = 20
export const MAX_NAME_LENGTH = 12

// 금액 상한 (원). 넘는 숫자는 입력칸에 들어가지 않음
// 모든 입력칸(월 수령액, 목표 여유자금, 지출 항목): 100억원
export const MAX_AMOUNT = 10000000000
export const AMOUNT_CAP_MESSAGE = '100억원(10,000,000,000원)까지 입력할 수 있어요'
// 금액은 1,000원 이상 (소수 없음)
export const MIN_AMOUNT = 1000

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

// 안 적었거나 0원 (1~999원은 아님)
export const isBlankAmount = (amount) => !Number(amount)

export const EMPTY_AMOUNT_TEXT = '금액을 입력해 주세요'

// [추천받기]에 꼭 필요한 칸 중 비었거나 1,000원 미만인 것 (isBlank: 빈칸 또는 0원). 대출 상환은 대출이 있을 때만
export const getMissingFields = (input) => {
  const loan = input.fixed.find((item) => item.lock === 'loan')
  const required = [
    { key: 'income', name: '월 수령액', value: input.income },
    { key: 'goal', name: '목표 여유자금', value: input.goal },
    ...(input.hasLoan ? [{ key: 'loan', name: '대출 상환', value: loan?.amount }] : []),
  ]
  return required.filter((field) => toAmount(field.value) === 0).map(({ key, name, value }) => ({ key, name, isBlank: isBlankAmount(value) }))
}

// '○○을 1,000원 이상 입력해 주세요' (이름은 받침으로 끝나는 것만: 월 수령액, 목표 여유자금, 대출 상환)
export const getNeedAmountText = (names) => `${names}을 ${formatNumber(MIN_AMOUNT)}원 이상 입력해 주세요`

const GOAL_TOO_BIG_TEXT = '목표 여유자금은 월 수령액보다 작게 입력해 주세요'
const SMALL_ITEM_TEXT = `${formatNumber(MIN_AMOUNT)}원 미만인 항목이 있어요. 금액을 고치거나 지워 주세요`
const NO_SPEND_TEXT = '지출 항목을 하나 이상 추가해 주세요'

// 1,000원 미만인 금액 (빈칸, 0원 포함). 지출 항목 줄의 금액을 확인할 때 씀
export const isSmallAmount = (amount) => Number(amount) < MIN_AMOUNT

// [추천받기]를 막는 첫 번째 이유. 없으면 null
// { type: 'missing', fields, text } / { type: 'goal', text } / { type: 'small', groups, text } / { type: 'empty', text }
export const getInputProblem = (input) => {
  const fields = getMissingFields(input)
  if (fields.length > 0) {
    // 전부 안 적었으면 짧게, 1,000원 미만이 섞였으면 이유를 함께 알림
    const text = fields.every((field) => field.isBlank)
      ? EMPTY_AMOUNT_TEXT
      : getNeedAmountText(fields.map((field) => field.name).join(', '))
    return { type: 'missing', fields, text }
  }
  if (toAmount(input.goal) >= toAmount(input.income)) return { type: 'goal', text: GOAL_TOO_BIG_TEXT }

  // 대출 상환은 위의 필수 칸에서 이미 확인함
  const items = { fixed: input.fixed.filter((item) => item.lock !== 'loan'), variable: input.variable }
  const groups = Object.keys(items).filter((group) => items[group].some((item) => isSmallAmount(item.amount)))
  if (groups.length > 0) {
    // 문제 있는 줄이 전부 빈칸(0원 포함)이면 짧게, 1~999원이 섞였으면 이유를 함께 알림
    const isAllBlank = groups.every((group) => items[group].filter((item) => isSmallAmount(item.amount)).every((item) => isBlankAmount(item.amount)))
    return { type: 'small', groups, text: isAllBlank ? EMPTY_AMOUNT_TEXT : SMALL_ITEM_TEXT }
  }

  // 대출 상환도 지출로 침
  if (getFixedTotal(input) + getVariableTotal(input) === 0) return { type: 'empty', text: NO_SPEND_TEXT }
  return null
}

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

// 고정지출 카드의 점검할 일. 항목 이름에 든 낱말로 고름 (위에서부터 먼저 맞는 것)
// 아끼는 금액은 사람마다 달라 숫자 없이 확인할 일만 적음
const CHECK_TIPS = [
  { words: ['대출', '이자'], text: '더 낮은 금리로 갈아탈 수 있는지 확인해 보세요' },
  { words: ['월세', '임대'], text: '월세 세액공제 대상인지 확인해 보세요' },
  { words: ['통신', '휴대폰', '핸드폰', '인터넷'], text: '알뜰폰이나 요금제를 바꿀 수 있는지 확인해 보세요' },
  { words: ['보험'], text: '겹치는 보장이 있는지 확인해 보세요' },
  { words: ['관리비', '전기', '가스', '수도', '공과금'], text: '새고 있는 전기, 난방, 물이 없는지 확인해 보세요' },
  { words: ['구독', 'OTT', '넷플릭스'], text: '자주 안 쓰는 구독이 있는지 확인해 보세요' },
  { words: ['교육', '학원', '학비'], text: '지원받을 수 있는 교육비 제도가 있는지 확인해 보세요' },
  { words: ['저축', '적금'], text: '월급날 자동이체로 먼저 모으고 있는지 확인해 보세요' },
]
const COMMON_CHECK = '꼭 필요한 지출인지 확인해 보세요'
const CHECK_COUNT = 3

// 금액 큰 고정지출 3개까지의 점검할 일: [{ id, name, text }]
export const getCheckTips = (input) =>
  getPartItems(input, 'fixed')
    .slice(0, CHECK_COUNT)
    .map(({ id, name }) => ({
      id,
      name,
      text: CHECK_TIPS.find(({ words }) => words.some((word) => name.includes(word)))?.text ?? COMMON_CHECK,
    }))

// 비고정지출 전체를 10% 줄였을 때 한 달에 남는 돈 (원 단위 반올림)
export const getVariableCut = (input) => Math.round(getVariableTotal(input) / 10)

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

// 마우스 상자의 항목: 큰 순서에 그 지출 합계 안의 비율(%, 합 100)을 붙임
export const getPartShares = (input, key) => {
  const items = getPartItems(input, key).map((item) => ({ id: item.id, name: item.name, amount: toAmount(item.amount) }))
  if (items.length === 0) return []
  const total = sumOf(items.map((item) => item.amount))
  return fitTo100(items.map((item) => ({ ...item, percent: toPercent(item.amount, total) })))
}

// 많이 쓰는 곳: 비고정지출에서 가장 큰 항목 { id, name, amount, percent }, 없으면 undefined
// 고정지출은 바로 줄이기 어려워 넣지 않음
export const getTopSpending = (input) => getPartShares(input, 'variable')[0]

// 월 지출 구성: 고정지출, 비고정지출, 남는 돈(수령액에서 지출을 뺀 나머지). 비율(%)은 수령액 기준(합 100)
// 지출이 수령액보다 많으면 고정지출, 비고정지출 비율은 지출 합계 기준(합 100)이고, 남는 돈은 음수 조각:
// amount는 음수, percent는 수령액에서 모자란 비율을 음수로 (-100보다 작을 수 있음). over에 넘친 금액
// width는 조각 길이(%, 금액의 크기 기준). 수령액이 없으면 null, 대출이 없으면 loan은 null
// 고정지출 비율(fixed), 대출 상환 비중(loan)은 수령액 기준이며 100을 넘겨 보여 주지 않음 (남는 돈의 음수 비율만 예외)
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

  const toShare = (amount) => ({ amount, percent: Math.min(100, toPercent(amount, income)) })
  const loanAmount = sumAmounts(input.fixed.filter((item) => item.lock === 'loan'))

  return {
    income,
    parts,
    over: Math.max(-left, 0),
    fixed: toShare(fixed),
    loan: input.hasLoan ? toShare(loanAmount) : null,
  }
}

// 원형 그래프 조각: 12시부터 시계 방향. start와 length는 그릴 위치와 길이(둘레 100), (x, y)는 비율을 적을 자리
// 있는 항목은 비율이 작아도 글자가 들어가게 최소 길이로 그리고, 나머지를 그만큼 줄임 (글자의 비율은 실제 값)
// SVG 그림은 폭 42, 가운데 (21, 21), 둘레가 100인 반지름
export const SLICE_RADIUS = 15.9155
const MIN_SLICE = 9
export const toSlices = (parts) => {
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
      x: 21 + SLICE_RADIUS * Math.sin(angle),
      y: 21 - SLICE_RADIUS * Math.cos(angle),
    }
  })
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
    words: ['생활용품', '생필품', '잡화', '세제', '휴지', '화장지'],
    tips: [
      { title: '장볼 때', value: '묶음 구매', text: '묶음으로 사면 훨씬 저렴해요' },
      { title: '사기 전에', value: '고민해보기', text: '꼭 필요한것인지 다시한번 생각해봐요' },
    ],
  },
  {
    words: ['사치', '여가', '쇼핑', '문화', '취미', '구독', '게임'],
    tips: [
      { title: '구독 정리', value: '1년 +12만원', tone: 'good', text: '구독 하나만 줄여도 12만원 아낄 수 있어요!', needs: 10000 },
      { title: '충동구매 막기', value: '하루 기다리기', text: '하루만 참으면 안 사도 될 게 보여요' },
    ],
  },
  // 이름이 '기타'인 항목 (다른 낱말이 든 이름은 위에서 먼저 맞음). 작은 지출 1번을 1만원으로 가정
  {
    words: ['기타'],
    tips: [
      { title: '기타 줄이기', value: '+3만원', tone: 'good', text: '작은 지출 3번만 덜 써도 한 달 약 3만원이 남아요!', needs: 30000 },
      { title: '예산 정하기', value: '주간 한도', text: '이번 주 쓸 돈을 정해 두면 덜 쓰게 돼요' },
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
// 화면은 [추천받기]를 눌렀을 때 필수 칸이 다 있으면 결과를 보여 줌
export const getGoalPlan = (input) => {
  const goal = toAmount(input.goal)
  const left = getLeft(input)
  if (left >= goal) return { status: 'met', goal, margin: left - goal }

  const shortfall = goal - left
  return { status: shortfall > getVariableTotal(input) ? 'short' : 'need', goal, shortfall }
}

// 조, 억, 만, 원으로 끊어 씀 (1만원 이상 금액의 아래 글, 1억 이상 결과 금액): '10억 3천만원', '9조 40억 4999만원', '45만 5000원'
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

// 금액 아래에 붙이는 읽기 쉬운 글: 1만원 이상만, 아니면 빈 글 ('-71만 8000원')
export const formatSubWon = (value) => {
  if (Math.abs(value) < MAN) return ''
  return `${value < 0 ? '-' : ''}${formatReadableWon(Math.abs(value))}`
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
        note: '아래 절약 포인트에서 아낄 곳을 찾아 보세요.',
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
