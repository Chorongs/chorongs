// 금액, 금리, 날짜 표시 함수 (화면 없는 계산). 값이 없거나 숫자가 아니면 '-'
const EMPTY = '-'

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

// 천 단위 쉼표: 1234567 → '1,234,567'
export function formatNumber(value) {
  const number = toNumber(value)
  if (number === null) return EMPTY
  return number.toLocaleString('ko-KR')
}

// 원 단위 금액을 읽기 쉽게 조, 억, 만, 원으로 끊어 씀 (입력칸, 금액 아래 표시용): 12345678 → '1,234만 5,678원', 120000000 → '1억 2,000만원', 5000 → '5,000원'
export function formatWonReadable(value) {
  const number = toNumber(value)
  if (number === null) return EMPTY

  const jo = Math.floor(number / 1000000000000)
  const eok = Math.floor((number % 1000000000000) / 100000000)
  const man = Math.floor((number % 100000000) / 10000)
  const rest = number % 10000
  const parts = []
  if (jo > 0) parts.push(`${formatNumber(jo)}조`)
  if (eok > 0) parts.push(`${formatNumber(eok)}억`)
  if (man > 0) parts.push(`${formatNumber(man)}만`)
  if (rest > 0 || parts.length === 0) parts.push(formatNumber(rest))
  return `${parts.join(' ')}원`
}

// 금액 글: unit '만원'(기본)이면 만원 단위 값, '원'이면 원 단위 값을 받는다.
// 10,000만원 이상은 억으로 묶음: 12000(만원) → '1억 2,000만원', 10000 → '1억원'
// 원 단위 값이 만원 단위로 딱 떨어지지 않으면 '12,345,678원'처럼 그대로 쓴다.
export function formatMoney(value, unit = '만원') {
  const number = toNumber(value)
  if (number === null) return EMPTY

  if (unit === '원') {
    if (number % 10000 !== 0) return `${formatNumber(number)}원`
    return formatMoney(number / 10000, '만원')
  }

  if (number >= 10000) {
    const eok = Math.floor(number / 10000)
    const rest = number % 10000
    return rest === 0 ? `${formatNumber(eok)}억원` : `${formatNumber(eok)}억 ${formatNumber(rest)}만원`
  }
  return `${formatNumber(number)}만원`
}

// 금액칸 최대를 넘기려 할 때 경고 글 (UI-09 isCapped). unit은 칸 단위 '원' 또는 '만원'
// 9999990000, '원' → '99억 9,999만원까지만 입력할 수 있어요' / 100000, '만원' → '10억원(100,000만원)까지만 입력할 수 있어요'
export function formatCapMessage(max, unit) {
  const amountText = unit === '만원' ? `${formatMoney(max)}(${formatNumber(max)}만원)` : formatMoney(max, '원')
  return `${amountText}까지만 입력할 수 있어요`
}

// 금리 숫자 (연 %): 소수 둘째 자리로 맞춤. 5.5 → '5.50', 2 → '2.00' (% 기호는 붙이지 않음)
export function formatRate(value) {
  const number = toNumber(value)
  if (number === null) return EMPTY
  return number.toFixed(2)
}

// 날짜: '2026-10-18' 또는 '2026-10-18T09:00:00' → '2026.10.18'
export function formatDate(value) {
  const matched = typeof value === 'string' ? value.match(/^(\d{4})-(\d{2})-(\d{2})/) : null
  if (!matched) return EMPTY
  return `${matched[1]}.${matched[2]}.${matched[3]}`
}

// 중도상환수수료: 0 → '없음', 숫자 → '최대 n%', 값 없음 → '기관 문의'
export function formatPrepayFee(prepayFeeMax) {
  const number = toNumber(prepayFeeMax)
  if (number === null) return '기관 문의'
  return number === 0 ? '없음' : `최대 ${formatRate(number)}%`
}

// 범위 글: 둘 다 있으면 'a ~ b', 한쪽만 있으면 '이상', '이하', 둘 다 없으면 '정보 없음' (prefix 예: '만 ', suffix 예: '세')
export function formatRange(min, max, prefix = '', suffix = '') {
  const low = toNumber(min)
  const high = toNumber(max)
  if (low !== null && high !== null) return `${prefix}${low}${suffix} ~ ${prefix}${high}${suffix}`
  if (low !== null) return `${prefix}${low}${suffix} 이상`
  if (high !== null) return `${prefix}${high}${suffix} 이하`
  return '정보 없음'
}

// 금리 범위 글: 둘 다 없으면 '금리는 기관 문의', 같으면 'a%', 다르면 'a ~ b%' (한쪽만 있으면 그 값 하나) (비교 카드, 비교할 상품 고르기)
export function formatRateRange(rateMin, rateMax) {
  if (rateMin == null && rateMax == null) return '금리는 기관 문의'
  const low = formatRate(rateMin ?? rateMax)
  const high = formatRate(rateMax ?? rateMin)
  return low === high ? `${low}%` : `${low} ~ ${high}%`
}

// 상품 태그 글: 그 종류(tagType, 예: REPAY, TARGET) 태그 값을 쉼표로 이음, 없으면 '정보 없음' (비교 카드, 비교표)
export function formatTagValues(product, tagType) {
  const values = (product.tags ?? []).filter((tag) => tag.tagType === tagType).map((tag) => tag.tagValue)
  return values.length > 0 ? values.join(', ') : '정보 없음'
}

// 그 종류(tagType) 태그가 하나라도 있는지: 값이 없으면 줄째 숨기는 칸 (랭킹 1~3위 칸, 비교 카드)
export function hasTagValues(product, tagType) {
  return (product.tags ?? []).some((tag) => tag.tagType === tagType)
}

// 시각: '2026-11-19T14:32:10' → '14:32' (관리자 끝나는 시각 '14:32까지', AD-03)
export function formatTime(value) {
  const matched = typeof value === 'string' ? value.match(/^\d{4}-\d{2}-\d{2}[T ](\d{2}):(\d{2})/) : null
  if (!matched) return EMPTY
  return `${matched[1]}:${matched[2]}`
}

// 날짜와 시각: '2026-11-19T14:32:10' → '2026.11.19 14:32' (관리자 이력, 마지막 로그인 등). 시각이 없으면 날짜만
export function formatDateTime(value) {
  const date = formatDate(value)
  const time = formatTime(value)
  if (date === EMPTY) return EMPTY
  return time === EMPTY ? date : `${date} ${time}`
}

// 서버 시각 글 'yyyy-MM-dd HH:mm' → ms (관리자 갱신 시각, 로그인 끝나는 시각). 글이 아니거나 읽을 수 없으면 NaN
// 시각까지 있는 값만 씀 (날짜만 있는 'yyyy-MM-dd'는 브라우저가 UTC 자정으로 읽어 9시간 어긋남)
export function parseDateTime(value) {
  if (typeof value !== 'string') return Number.NaN
  return new Date(value.replace(' ', 'T')).getTime()
}

// 몇 시간 뒤 날짜와 시각: ('2026-11-19 14:32', 24) → '2026.11.20 14:32' (갱신 결과를 반영할 수 있는 마지막 시각, AD-04, AD-05)
export function formatDeadline(value, hours) {
  const time = parseDateTime(value)
  if (Number.isNaN(time)) return EMPTY
  const date = new Date(time)
  date.setHours(date.getHours() + hours)
  const pad = (number) => String(number).padStart(2, '0')
  return formatDateTime(
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`,
  )
}

// 코드 → 화면 글: 이름 표(labels)에서 찾고, 표에 없는 코드는 영어 코드 대신 fallback ('기타'), 값이 없으면 '-'
export function labelOf(labels, code, fallback = '기타') {
  if (code === null || code === undefined || code === '') return EMPTY
  return labels && Object.hasOwn(labels, code) ? labels[code] : fallback
}

// 탈퇴해 이름이 지워진 관리자를 가리키는 글 (승인한 사람, 반영 이력과 활동 기록의 누가)
export const REMOVED_ADMIN_TEXT = '탈퇴한 관리자'

// 관리자를 승인한 사람 글 (AdminResponseDTO approvedBy, approvedByName): 이름 / 번호만 남았으면 '탈퇴한 관리자' / 둘 다 없으면 첫 관리자
export function approvedByText(admin) {
  if (admin.approvedByName) return admin.approvedByName
  if (admin.approvedBy !== null && admin.approvedBy !== undefined) return REMOVED_ADMIN_TEXT
  return '첫 관리자 자동 승인'
}

// 생년월일 칸 값: 숫자만 8자리까지 남겨 'YYYY-MM-DD' 모양으로 이음 (예: '199001' → '1990-01', '19900101' → '1990-01-01')
// 칸에는 숫자만 보이고, 검사와 서버로 보낼 때 이 모양을 씀 (BirthDateField). 붙여 넣은 '1990.01.01'도 같은 모양으로
// (월, 일을 0을 채운 두 자리로 붙여 넣을 때만 맞음. '1990.1.1'은 숫자 '199011'이 되어 칸에 보이는 숫자로 고치게 됨)
// 맞는 날짜인지(만 19세 이상 포함)는 validate.js isAdultBirthDate, 치는 동안 상태는 getBirthInputState
export function formatBirthInput(text) {
  const digits = String(text ?? '').replace(/\D/g, '').slice(0, 8)
  return [digits.slice(0, 4), digits.slice(4, 6), digits.slice(6, 8)].filter(Boolean).join('-')
}

// PDF 쪽 나누기: 구역(blocks: [{ top, bottom }], 위에서부터)을 자르지 않고 pageHeight씩 묶어 쪽마다의 { top, bottom }을 돌려줌
// 한 구역이 쪽보다 크면 그 구역만 한 쪽
export const getPageRanges = (blocks, pageHeight) =>
  blocks.reduce((pages, block) => {
    const last = pages[pages.length - 1]
    if (last && block.bottom - last.top <= pageHeight) {
      return [...pages.slice(0, -1), { top: last.top, bottom: block.bottom }]
    }
    return [...pages, { top: block.top, bottom: block.bottom }]
  }, [])

// 웹 글꼴 CSS에서 그림에 담을 @font-face만 고름: 쓰는 굵기(weights: Set<'400' 같은 글>)이고,
// 글자 범위(unicode-range)가 나뉜 글꼴은 영문, 숫자 묶음(U+0000-00FF)만
export const pickFontFaces = (css, weights) =>
  (css.match(/@font-face\s*\{[^}]*\}/g) ?? []).filter((face) => {
    const weight = face.match(/font-weight:\s*(\d+)\s*[;}]/)?.[1]
    if (weight && !weights.has(weight)) return false
    return !face.includes('unicode-range') || face.includes('U+0000-00FF')
  })
