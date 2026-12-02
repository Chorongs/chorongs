import styled from 'styled-components'
import {
  IMPORT_SOURCE_LABEL,
  PRODUCT_CODE_LABEL,
  PRODUCT_FIELD_LABEL,
  RATE_KEY_LABEL,
  RATE_KIND_LABEL,
} from '../../constants/options'
import { formatRateRange, labelOf } from '../../utils/format'

// 상품 값 표: 칸 | 지금 | 새 값 (갱신 미리 보기 AD-05), 칸 | 지금 (신고 상품 전체 값 AD-07), 칸 | 바뀌기 전 | 지금 (반영 이력 AD-06)
// data: { before, after, changedFields } (값은 DB 칸 이름 키, API-60 모양) / 이름 표(PRODUCT_FIELD_LABEL)의 칸만, 그 순서대로
// labels: 열 이름 바꾸기 / changedFields가 없으면 두 값의 글을 비교해 바뀐 칸을 찾음
//   비교할 때 바뀌기 전 기록에 없는 칸은 '(기록 없음)'이고 바뀜으로 보지 않음, 칩과 구간 금리는 순서와 상관없이 비교
const YN_TEXT = { Y: '예', N: '아니요' }

// 바뀐 칸 줄은 연한 노란 바탕
const PreviewTable = styled.div`
  max-height: 60vh;
  margin-bottom: 20px;
  overflow-y: auto;
  border-top: 2px solid var(--ink);
  font-size: var(--fs-sm);
`

const PreviewRow = styled.div`
  display: grid;
  grid-template-columns: ${({ $cols }) => ($cols === 3 ? '120px minmax(0, 1fr) minmax(0, 1fr)' : '120px minmax(0, 1fr)')};
  gap: 12px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--line);
  color: var(--ink);
  overflow-wrap: anywhere;
  ${({ $isHead }) => $isHead && 'color: var(--cocoa); font-size: var(--fs-xs); font-weight: 700;'}
  ${({ $isChanged }) => $isChanged && 'background: var(--warn-soft); font-weight: 700;'}
  > span:first-child {
    color: var(--cocoa);
    font-weight: 600;
  }
`

// 구간 금리 1줄 글: '신용 구간 900 초과: 금리' (이름 표에 없는 코드는 '기타')
function rateText(rate) {
  const kind = labelOf(RATE_KIND_LABEL, rate.rate_kind)
  const key = labelOf(RATE_KEY_LABEL[rate.rate_kind], rate.rate_key)
  return `${kind} ${key}: ${formatRateRange(rate.rate_min, rate.rate_max)}`
}

// 값 글: 빈 값 '-', Y/N은 '예/아니요', 코드 값은 한글 이름 (표에 없으면 '기타'), 칩은 값만 쉼표로, 구간 금리는 줄 글을 ' / '로 이음
function fieldText(key, value) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'tags') return value.length > 0 ? value.map((tag) => tag.tag_value).join(', ') : '-'
  if (key === 'rates') return value.length > 0 ? value.map(rateText).join(' / ') : '-'
  if (key === 'source') return labelOf(IMPORT_SOURCE_LABEL, value)
  if (key.endsWith('_yn')) return labelOf(YN_TEXT, value)
  if (PRODUCT_CODE_LABEL[key]) return labelOf(PRODUCT_CODE_LABEL[key], value)
  return String(value)
}

// 비교용 글: 코드는 화면 글이 아니라 원래 값으로 비교 (이름 표에 없는 서로 다른 두 코드가 둘 다 '기타'로 보여도 바뀜으로 잡음)
// 칩, 구간 금리 같은 목록은 DB에서 정렬 없이 읽어서 순서만 다를 수 있음 → 글로 바꾼 뒤 정렬
function compareText(key, value) {
  if (value === null || value === undefined || value === '') return '-'
  if (!Array.isArray(value)) return String(value)
  return value
    .map((one) =>
      key === 'rates' ? `${one.rate_kind} ${one.rate_key}: ${formatRateRange(one.rate_min, one.rate_max)}` : fieldText(key, [one]),
    )
    .sort()
    .join(' / ')
}

// 상품 값 창 본문: 불러오는 중, 실패 상자, 표 중 하나를 담고 아래 버튼 줄과 20px (표의 아래 여백은 빼서 두 배로 벌어지지 않게)
// 갱신 미리 보기(AD-05), 신고 상품 전체 값(AD-07)이 같이 씀
const Body = styled.div`
  margin-bottom: 20px;
  & > :last-child {
    margin-bottom: 0;
  }
`

export function PreviewBody({ children }) {
  return <Body>{children}</Body>
}

function PreviewFields({ data, labels }) {
  const { before, after } = data
  const isCompared = !data.changedFields && Boolean(before && after)
  const isMissing = (key) => isCompared && !(key in before)
  const changed =
    data.changedFields ??
    (isCompared
      ? Object.keys(PRODUCT_FIELD_LABEL).filter((key) => !isMissing(key) && compareText(key, before[key]) !== compareText(key, after[key]))
      : [])
  const cols = before && after ? 3 : 2
  return (
    <PreviewTable role="table" aria-label="상품 값">
      <PreviewRow role="row" $cols={cols} $isHead>
        <span role="columnheader">칸</span>
        {before && <span role="columnheader">{labels?.before ?? '지금'}</span>}
        {after && <span role="columnheader">{labels?.after ?? (before ? '새 값' : '반영할 값')}</span>}
      </PreviewRow>
      {Object.entries(PRODUCT_FIELD_LABEL).map(([key, label]) => (
        <PreviewRow key={key} role="row" $cols={cols} $isChanged={changed.includes(key)}>
          <span role="rowheader">
            {label}
            {changed.includes(key) && ' (바뀜)'}
          </span>
          {before && <span role="cell">{isMissing(key) ? '(기록 없음)' : fieldText(key, before[key])}</span>}
          {after && <span role="cell">{fieldText(key, after[key])}</span>}
        </PreviewRow>
      ))}
    </PreviewTable>
  )
}

export default PreviewFields
