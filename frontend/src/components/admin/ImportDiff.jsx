import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { CHECK_REASON_LABEL, IMPORT_CHANGE_TYPE_LABEL, IMPORT_SOURCE_LABEL, PRODUCT_FIELD_LABEL } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { formatDateTime } from '../../utils/format'
import { Button, InlineError, Tag } from '../../styles/common'
import ConfirmDialog from '../common/ConfirmDialog'
import ChipGroup from '../ui/ChipGroup'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import Pager from '../ui/Pager'
import PreviewFields from './PreviewFields'

// AD-05 바뀐 상품 확인, 반영 (② 바뀐 내용 확인 후 반영)
// job: ①이 넘긴 반영 전 작업 (ImportStatusResponseDTO, jobStatus DONE. 없으면 안내만). AdminPage가 key={jobId}로 그려 작업마다 새로 시작
// shouldScroll: 갱신이 끝나 넘겼을 때만 ②로 스크롤 (화면을 열 때 이어서 보여 줄 때는 안 함)
//   → 처음 선택 = '확인 필요'(CHECK) 뺀 항목 모두
// 보이는 것: 출처별 결과 한 줄 / 구분 칩 (전체 + 구분별 개수) / 표 (전체 선택, 구분, 상품명·금융사, 바뀐 내용, 출처) / 반영 바 (선택 n건 + 구분별 수) / 확인 창 / 완료 상자
// '확인 필요'는 사유(checkReasons) 표시 + 선택 불가 / '바뀐 내용'은 바뀐 칸 이름(changedFields → 한글 이름, 쉼표로 이음) / 숨긴 상품(hiddenYn Y)은 '숨김 중'
// 표는 20건씩 쪽 넘김 (받은 목록을 화면에서 나눔) / 줄(카드)이나 상품명을 누르면 → API-60 → 칸 | 지금 | 새 값 창 (바뀐 칸 강조, 신고 상품 관리와 같은 방식)
// [사이트에 반영] → 확인 창 → API-34 { itemIds, baseVersion (작업의 baseVersion 그대로) } → API-33으로 작업을 다시 받아 onPublished(작업) (현황 다시 불러옴. 이력은 그 메뉴를 열 때 새로 불러옴)
//   반영한 항목은 서버 목록에서 빠지고, 남은 항목이 있으면 완료 안내 + 표를 이어서 보여 줌 (일부만 골라 반영해도 나머지는 그대로). 없으면 완료 상자만
// 422 → '확인 필요 항목 빼고 다시' / 409 VERSION_CONFLICT → 다시 갱신해 검토한 뒤 반영 / 409 CONFLICT → 서버 문구 (24시간 지남) / 0건이면 버튼 잠금, 연타 방지 (E5)
// 기준 버전(baseVersion)이 없는 작업(상품 첫 적재 INIT 전에 갱신한 결과)은 ①이 걸러 넘기지 않음. 혹시 받아도 목록 대신 안내만 (서버에 보내면 400)
const NO_BASE_VERSION_TEXT =
  '사이트에 첫 상품 게시가 되기 전에 갱신한 결과라 반영할 수 없어요. ①에서 다시 갱신해 검토한 뒤 반영해 주세요'
const CHECK = 'CHECK'
const PAGE_SIZE = 20 // 한 쪽에 보이는 바뀐 상품 수 (UI-28 Pager)
const KEEP_HOURS = 24 // 갱신 결과를 반영할 수 있는 시간 (FastAPI imports.py KEEP_HOURS와 같게)

const CHANGE_TYPE_VARIANT = { NEW: 'good', CHANGE: 'acc', REMOVE: 'default', REOPEN: 'good', CHECK: 'bad' }

// 반영 바, 확인 창의 구분별 수 순서
const COUNT_TYPES = ['NEW', 'CHANGE', 'REOPEN', 'REMOVE']

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  scroll-margin-top: 88px;
`

const SecHead = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 8px;
  h2 {
    font-size: var(--fs-h4);
    font-weight: 800;
  }
  p {
    margin-top: 4px;
    color: var(--cocoa);
    font-size: var(--fs-md);
  }
`

const No = styled.span`
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--ink);
  color: var(--paper);
  font-family: var(--f-num);
  font-size: var(--fs-base);
  font-weight: 900;
`

const Meta = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.55;
  b {
    color: var(--ink-2);
  }
`

const SourceFail = styled.p`
  color: var(--bad);
  font-size: var(--fs-sm);
  font-weight: 600;
`

// 표: 위 2px 검은 선, 줄마다 1px 구분선. 900px 미만은 체크 | 상품 | 구분 → 아래로 바뀐 내용, 출처
const List = styled.div`
  border-top: 2px solid var(--ink);
`

const Row = styled.div`
  display: grid;
  grid-template-columns: 24px 82px minmax(0, 1fr) minmax(0, 1.5fr) 104px;
  gap: 16px;
  align-items: start;
  padding: 16px 6px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  &:hover {
    background: var(--mist);
  }
  ${({ $isBad }) =>
    $isBad &&
    `
    margin: 6px 0;
    border-radius: var(--r-sm);
    border-bottom-color: transparent;
    background: var(--bad-soft);
  `}
  input {
    width: 18px;
    height: 18px;
    margin: 4px 0 0;
    accent-color: var(--brand-strong);
  }
  @media (max-width: 899px) {
    grid-template-columns: 22px minmax(0, 1fr) auto;
    gap: 6px 12px;
    padding: 14px 4px;
  }
`

const HeadRow = styled(Row)`
  align-items: center;
  padding: 10px 6px;
  cursor: default;
  &:hover {
    background: none;
  }
  color: var(--cocoa);
  font-size: var(--fs-xs);
  font-weight: 700;
  input {
    margin: 0;
  }
  @media (max-width: 899px) {
    grid-template-columns: 22px minmax(0, 1fr);
    > span:nth-child(n + 3) {
      display: none;
    }
  }
`

// 상품명: 키보드로도 미리 보기를 열 수 있게 버튼 (신고 상품 관리 상품명과 같은 모양)
const NameButton = styled.button`
  display: block;
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: var(--fs-base);
  font-weight: 800;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
`

const Type = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  @media (max-width: 899px) {
    grid-column: 3;
    grid-row: 1;
  }
`

const Name = styled.span`
  min-width: 0;
  small {
    display: block;
    margin-top: 2px;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
  @media (max-width: 899px) {
    grid-column: 2;
    grid-row: 1;
  }
`

const Changes = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--ink-2);
  font-size: var(--fs-md);
  /* 이름('바뀐 칸')은 왼쪽에 고정, 내용이 길면 내용 칸 안에서만 줄바꿈 (이름 아래로 내려가지 않게) */
  li {
    display: flex;
    flex-wrap: nowrap;
    gap: 4px 8px;
    align-items: baseline;
    line-height: 1.5;
  }
  li > span:first-child {
    min-width: 78px;
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  li > span:first-child:not(:last-child) {
    flex: none;
  }
  li > span:last-child {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  @media (max-width: 899px) {
    grid-column: 2 / -1;
    grid-row: 2;
    li > span:first-child {
      min-width: 0;
    }
  }
`

const Reason = styled.li`
  && {
    flex-wrap: nowrap;
    align-items: flex-start;
    color: var(--bad);
    font-weight: 700;
  }
  && > span:first-child {
    flex: none;
    min-width: 0;
    margin-top: 3px;
    color: var(--bad);
  }
`

const Source = styled.span`
  color: var(--ink-2);
  font-size: var(--fs-sm);
  font-weight: 600;
  @media (max-width: 899px) {
    grid-column: 2 / -1;
    grid-row: 3;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
`

// 반영 바: 아래에 붙는 검은 바 + 주 버튼 / 반영 오류 글은 바 맨 위 한 줄 (목록이 길어도 늘 보이게, 연한 빨강 바탕)
const Bar = styled.div`
  position: sticky;
  bottom: 16px;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
  padding: 12px 12px 12px 22px;
  border-radius: var(--r-md);
  background: var(--ink);
  color: var(--paper);
  box-shadow: var(--shadow-pop);
  b {
    margin-right: 8px;
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  span {
    font-size: var(--fs-sm);
    opacity: 0.8;
  }
  > p {
    flex-basis: 100%;
    padding: 8px 12px;
    border-radius: var(--r-sm);
    background: var(--bad-soft);
  }
  @media (max-width: 899px) {
    bottom: calc(66px + 12px + env(safe-area-inset-bottom));
    padding: 12px 12px 12px 16px;
    button {
      flex: 1 1 auto;
    }
  }
`

// 완료 상자
const Done = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 22px;
  border-radius: var(--r-md);
  background: var(--good-soft);
  color: var(--ink-2);
  font-size: var(--fs-md);
  > span {
    flex: none;
    color: var(--good);
  }
  b {
    color: var(--ink);
    font-size: var(--fs-lg);
  }
  p {
    margin-top: 2px;
  }
`

const DoneLinks = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
`

// 빈 상태: 점선 상자 + 아이콘
const Empty = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 36px 20px;
  border: 1px dashed var(--line-2);
  border-radius: var(--r-md);
  color: var(--cocoa);
  font-size: var(--fs-md);
  text-align: center;
`

// 미리 보기 창: 불러오는 중, 실패 안내
const PreviewStatus = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 36px 20px;
  color: var(--cocoa);
  font-size: var(--fs-md);
  text-align: center;
`

const DialogTitle = styled.h2`
  margin-bottom: 16px;
  font-size: var(--fs-h3);
  font-weight: 800;
`

// 확인 창 숫자 4칸
const Nums = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  margin-bottom: 12px;
  overflow: hidden;
  border-radius: var(--r-md);
  background: var(--line);
  > div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    padding: 16px 18px;
    background: var(--mist);
  }
  small {
    color: var(--cocoa);
    font-size: var(--fs-xs);
    font-weight: 700;
  }
  b {
    font-family: var(--f-num);
    font-size: var(--fs-xl);
    font-weight: 900;
    white-space: nowrap;
  }
  b small {
    margin-left: 2px;
    color: inherit;
    font-family: var(--f-ui);
    font-weight: 800;
  }
  @media (max-width: 899px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

const Mine = styled.p`
  margin-bottom: 20px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.6;
`

const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`

// 반영할 수 있는 마지막 시각 글: 갱신 시각('yyyy-MM-dd HH:mm') + KEEP_HOURS → formatDateTime 모양 (읽을 수 없으면 null)
function deadlineText(finishedAt) {
  if (typeof finishedAt !== 'string') return null
  const date = new Date(finishedAt.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return null
  date.setHours(date.getHours() + KEEP_HOURS)
  const pad = (number) => String(number).padStart(2, '0')
  const text = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  return formatDateTime(text)
}

// 구분별 수 글: '신규 a · 변경 b · 다시 게시 c · 판매 종료 d'
function countText(items) {
  return COUNT_TYPES.map((type) => `${IMPORT_CHANGE_TYPE_LABEL[type]} ${items.filter((item) => item.diffType === type).length}`).join(' · ')
}

// 바뀐 내용 칸: 구분마다 설명 줄 + 바뀐 칸 이름 + 숨김 안내 + 확인 필요 사유
function ChangeLines({ item }) {
  const fields = item.changedFields ?? []
  const lines = []
  if (item.diffType === 'NEW') lines.push(['새 상품', '반영하면 사이트에 바로 보여요'])
  if (item.diffType === 'REMOVE') {
    lines.push([null, '출처 목록에서 빠졌어요. 반영하면 판매 종료로 바뀌고, 찜 · 최근 본 · 비교 내역에는 ‘판매 종료’ 딱지로 남아요'])
  }
  if (fields.length > 0 && item.diffType !== 'NEW') {
    lines.push(['바뀐 칸', fields.map((field) => PRODUCT_FIELD_LABEL[field] ?? field).join(', ')])
  }
  if (item.diffType === 'REOPEN') lines.push([null, '판매 종료된 상품이 다시 왔어요. 반영하면 다시 게시해요'])
  if (item.hiddenYn === 'Y' && item.diffType !== 'REMOVE') {
    lines.push([null, '숨긴 상품이라 반영해도 숨김을 유지해요. 반영한 뒤 신고 상품 관리의 숨김 중에서 다시 보이기를 검토해 주세요'])
  }

  return (
    <Changes>
      {lines.map(([label, body], index) => (
        <li key={index}>
          {label && <span>{label}</span>}
          {Array.isArray(body) ? body : <span>{body}</span>}
        </li>
      ))}
      {(item.checkReasons ?? []).map((reason) => (
        <Reason key={reason}>
          <span>
            <Icon name="alert" size={14} />
          </span>
          <span>
            {CHECK_REASON_LABEL[reason] ?? reason}. 출처 자료 문제라 이번에는 반영하지 않아요. 출처가 고쳐지면 다음 갱신 때 다시 비교해요. 계속
            보이면 관계자에게 알려 주세요
          </span>
        </Reason>
      ))}
    </Changes>
  )
}

function ImportDiff({ job, shouldScroll, onPublished }) {
  const wrapRef = useRef(null)
  const showToast = useUiStore((state) => state.showToast)
  const items = job?.items ?? []
  const [filter, setFilter] = useState('ALL')
  const [page, setPage] = useState(1)
  // 처음 선택: '확인 필요' 뺀 항목 모두 (작업마다 새로 그려지므로 useState 초기값으로)
  const [selectedIds, setSelectedIds] = useState(() =>
    items.filter((item) => item.diffType !== CHECK).map((item) => item.itemId),
  )
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isPublishing, setIsPublishing] = useState(false)
  // 반영 결과 { version, count, text, rest (남은 반영할 항목 수, 다시 받지 못했으면 null) }
  // rest가 0이나 null이면 표 대신 완료 상자, 남았으면 표 위에 안내만 띄우고 이어서 반영
  const [published, setPublished] = useState(null)
  const [error, setError] = useState('')
  // 미리 보기 창 { item, status: loading | error | done, data } (닫으면 null)
  const [preview, setPreview] = useState(null)

  // 작업이 들어오면 ②로 스크롤
  useEffect(() => {
    if (job && shouldScroll) wrapRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [job, shouldScroll])

  const countOf = (type) => items.filter((item) => item.diffType === type).length
  const chipOptions = [
    { value: 'ALL', label: `전체 ${items.length}` },
    ...Object.entries(IMPORT_CHANGE_TYPE_LABEL).map(([value, label]) => ({ value, label: `${label} ${countOf(value)}` })),
  ]
  const visibleItems = filter === 'ALL' ? items : items.filter((item) => item.diffType === filter)
  // 받은 항목을 화면에서 PAGE_SIZE개씩 나눠 보여 줌 (선택은 쪽을 넘겨도 유지)
  const pageItems = visibleItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const visibleValidIds = visibleItems.filter((item) => item.diffType !== CHECK).map((item) => item.itemId)
  const isAllVisibleSelected = visibleValidIds.length > 0 && visibleValidIds.every((id) => selectedIds.includes(id))
  const selectedItems = items.filter((item) => selectedIds.includes(item.itemId))
  const hasBaseVersion = job?.baseVersion !== null && job?.baseVersion !== undefined

  const handleToggle = (itemId, checked) => {
    setSelectedIds((prev) => (checked ? [...prev, itemId] : prev.filter((id) => id !== itemId)))
  }

  // 미리 보기 → API-60. 창을 닫았거나 다른 항목을 열었으면 늦게 온 응답은 버림, 401은 공통 처리에 맡김
  const handlePreview = async (item) => {
    setPreview({ item, status: 'loading', data: null })
    try {
      const data = await adminApi.getImportItem(job.jobId, item.itemId)
      setPreview((prev) => (prev?.item.itemId === item.itemId ? { ...prev, status: 'done', data } : prev))
    } catch (err) {
      if (err.response?.status === 401) return
      setPreview((prev) => (prev?.item.itemId === item.itemId ? { ...prev, status: 'error' } : prev))
    }
  }

  // 줄 클릭: 체크 칸, 상품명 버튼은 제 동작만
  const handleRowClick = (event, item) => {
    if (event.target.closest('button, input')) return
    handlePreview(item)
  }

  // 칩을 바꾸면 1쪽부터
  const handleFilter = (value) => {
    setFilter(value)
    setPage(1)
  }

  // 고른 칩의 항목(다른 쪽 포함) 중 반영할 수 있는 것 모두 선택 / 해제
  const handleToggleAll = (checked) => {
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, ...visibleValidIds])] : prev.filter((id) => !visibleValidIds.includes(id)),
    )
  }

  const handlePublish = async () => {
    setError('')
    setIsPublishing(true)
    try {
      const result = await adminApi.postPublish(job.jobId, { itemIds: selectedIds, baseVersion: job.baseVersion })
      setIsConfirmOpen(false)
      // 반영한 항목은 서버 목록에서 빠짐 → 작업을 다시 받아 남은 항목을 이어서 보여 줌 (못 받으면 완료 상자만)
      const nextJob = await adminApi.getImport(job.jobId).catch(() => null)
      const isOpen = nextJob?.jobStatus === 'DONE'
      const rest = isOpen ? (nextJob.items ?? []).filter((item) => item.diffType !== CHECK).length : null
      setPublished({ version: result?.version ?? '-', count: selectedItems.length, text: countText(selectedItems), rest })
      setSelectedIds([])
      setPage(1)
      showToast(`v${result?.version ?? '-'}로 반영했어요. 사용자 화면에 바로 보여요`)
      onPublished(isOpen ? nextJob : null)
    } catch (err) {
      const code = err.response?.status
      const errorCode = err.response?.data?.code
      setIsConfirmOpen(false)
      if (code === 422) setError('확인 필요 항목을 빼고 다시 반영해 주세요')
      else if (code === 409 && errorCode === 'VERSION_CONFLICT') {
        setError('그사이 다른 관리자가 상품을 반영하거나 되돌렸어요. ①에서 다시 갱신해 검토한 뒤 반영해 주세요')
      }
      else if (code === 409) setError(err.response.data?.message ?? '갱신한 지 24시간이 지났어요. 다시 갱신해 주세요')
      else if (code !== 401) setError(err.response?.data?.message ?? '반영하지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsPublishing(false)
    }
  }

  const deadline = deadlineText(job?.finishedAt)
  const sourceResults = job?.sourceResults ?? []
  const okResults = sourceResults.filter((result) => result.success)
  const failResults = sourceResults.filter((result) => !result.success)

  // 반영 완료 상자: 남은 항목이 없으면 표 대신, 남았으면 표 위에
  const doneBox = published && (
    <Done role="status">
      <Icon name="check" size={24} />
      <div>
        <b>v{published.version}로 반영했어요</b>
        <p>
          {published.count}건이 사용자 화면에 바로 반영됐어요 ({published.text})
          {published.rest > 0 && ` · 남은 바뀐 상품 ${published.rest}건은 아래에서 이어서 검토해 반영할 수 있어요`}
        </p>
        <DoneLinks>
          <Button as={Link} to="/ranking" $variant="outline" $size="sm">
            대출 랭킹에서 확인
            <Icon name="arrow" size={13} />
          </Button>
          <Button as={Link} to="/search" $variant="outline" $size="sm">
            상품 찾기에서 확인
            <Icon name="arrow" size={13} />
          </Button>
        </DoneLinks>
      </div>
    </Done>
  )

  let body
  if (!job) {
    body = (
      <Empty>
        <Icon name="refresh" size={24} />① [최신 상품 갱신하기]를 누르면 지금 사이트와 달라진 상품이 여기에 나와요
      </Empty>
    )
  } else if (!hasBaseVersion) {
    body = <Empty>{NO_BASE_VERSION_TEXT}</Empty>
  } else if (published && !published.rest) {
    body = doneBox
  } else if (items.length === 0) {
    body = (
      <>
        <Meta>
          {okResults.map((result) => `${IMPORT_SOURCE_LABEL[result.source] ?? result.source} ${result.count ?? 0}개`).join(' · ')}를 받아 왔어요
        </Meta>
        <Empty>
          <Icon name="check" size={24} />
          바뀐 상품이 없어요. 사이트가 최신 상태예요
        </Empty>
      </>
    )
  } else {
    body = (
      <>
        {doneBox}
        <Meta>
          {okResults.map((result) => `${IMPORT_SOURCE_LABEL[result.source] ?? result.source} ${result.count ?? 0}개`).join(' · ')}를 받아 왔어요. 바뀐 상품{' '}
          <b>{items.length}개</b>
          {deadline && (
            <>
              <br />
              {formatDateTime(job.finishedAt)}에 갱신한 결과예요. <b>{deadline}</b>까지 반영할 수 있어요
            </>
          )}
        </Meta>
        {failResults.map((result) => (
          <SourceFail key={result.source}>
            {/* 서버 오류 글(result.error)은 내부 정보라 화면에 안 보임 */}
            {IMPORT_SOURCE_LABEL[result.source] ?? result.source}: 받아 오지 못했어요. 이 출처 상품은 이번에 바꾸지 않아요. 잠시 뒤 다시 갱신해 주세요
          </SourceFail>
        ))}
        <ChipGroup options={chipOptions} value={filter} onChange={handleFilter} size="sm" label="구분별로 보기" />
        <List role="table" aria-label="바뀐 상품">
          <HeadRow role="row">
            <span role="columnheader">
              <input
                type="checkbox"
                aria-label={`이 구분에서 반영할 수 있는 ${visibleValidIds.length}건 모두 선택`}
                title={`이 구분에서 반영할 수 있는 ${visibleValidIds.length}건 모두 선택 (다른 쪽 포함)`}
                checked={isAllVisibleSelected}
                disabled={visibleValidIds.length === 0}
                onChange={(event) => handleToggleAll(event.target.checked)}
              />
            </span>
            <span role="columnheader">구분</span>
            <span role="columnheader">상품</span>
            <span role="columnheader">바뀐 내용</span>
            <span role="columnheader">출처</span>
          </HeadRow>
          {visibleItems.length === 0 && <Empty>해당하는 바뀐 상품이 없어요</Empty>}
          {pageItems.map((item) => {
            const isCheck = item.diffType === CHECK
            return (
              <Row key={item.itemId} role="row" $isBad={isCheck} onClick={(event) => handleRowClick(event, item)}>
                <span role="cell">
                  <input
                    type="checkbox"
                    aria-label={`${item.productName ?? '상품'} 반영`}
                    checked={selectedIds.includes(item.itemId)}
                    disabled={isCheck}
                    onChange={(event) => handleToggle(item.itemId, event.target.checked)}
                  />
                </span>
                <Type role="cell">
                  <Tag $variant={CHANGE_TYPE_VARIANT[item.diffType]}>{IMPORT_CHANGE_TYPE_LABEL[item.diffType] ?? item.diffType}</Tag>
                  {item.hiddenYn === 'Y' && <Tag $variant="warn">숨김 중</Tag>}
                </Type>
                <Name role="cell">
                  <NameButton type="button" onClick={() => handlePreview(item)}>
                    {item.productName || '(상품명 없음)'}
                  </NameButton>
                  <small>{item.companyName || '(기관 없음)'}</small>
                </Name>
                <ChangeLines item={item} />
                <Source role="cell">{IMPORT_SOURCE_LABEL[item.source] ?? item.source}</Source>
              </Row>
            )
          })}
        </List>
        <Pager page={page} pageCount={Math.ceil(visibleItems.length / PAGE_SIZE)} onChange={setPage} label="바뀐 상품 쪽" />
        <Bar>
          <InlineError>{error}</InlineError>
          <div>
            <b>선택 {selectedItems.length}건</b>
            <span>{countText(selectedItems)}</span>
          </div>
          <Button onClick={() => setIsConfirmOpen(true)} disabled={selectedItems.length === 0 || isPublishing}>
            사이트에 반영
          </Button>
        </Bar>
      </>
    )
  }

  return (
    <Wrap ref={wrapRef} aria-labelledby="import-diff-title">
      <SecHead>
        <No aria-hidden="true">2</No>
        <div>
          <h2 id="import-diff-title">확인 후 사이트에 반영</h2>
          <p>바뀐 내용을 확인하고 반영할 항목만 고르세요. ‘확인 필요’ 항목은 출처 자료에 문제가 있어 반영할 수 없어요.</p>
        </div>
      </SecHead>
      {body}

      <Modal isOpen={preview !== null} onClose={() => setPreview(null)} label="바뀐 상품 미리 보기" width={720} showClose={false}>
        {preview !== null && (
          <>
            <DialogTitle>
              {preview.item.productName || '(상품명 없음)'} · {preview.item.companyName || '(기관 없음)'}{' '}
              <Tag $variant={CHANGE_TYPE_VARIANT[preview.item.diffType]}>
                {IMPORT_CHANGE_TYPE_LABEL[preview.item.diffType] ?? preview.item.diffType}
              </Tag>
            </DialogTitle>
            {preview.status === 'loading' && <PreviewStatus role="status">불러오는 중이에요</PreviewStatus>}
            {preview.status === 'error' && (
              <PreviewStatus>
                상품 값을 불러오지 못했어요
                <Button $size="sm" $variant="outline" onClick={() => handlePreview(preview.item)}>
                  다시 시도
                </Button>
              </PreviewStatus>
            )}
            {preview.status === 'done' && <PreviewFields data={preview.data} />}
            <DialogActions>
              <Button $variant="outline" onClick={() => setPreview(null)}>
                닫기
              </Button>
            </DialogActions>
          </>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        label="사이트에 반영"
        title={`${selectedItems.length}건을 사이트에 반영할까요?`}
        titleSize="lg"
        confirmLabel="반영하기"
        onConfirm={handlePublish}
        isConfirmDisabled={isPublishing}
        width={520}
      >
        <Nums>
          {COUNT_TYPES.map((type) => (
            <div key={type}>
              <small>{IMPORT_CHANGE_TYPE_LABEL[type]}</small>
              <b>
                {selectedItems.filter((item) => item.diffType === type).length}
                <small>건</small>
              </b>
            </div>
          ))}
        </Nums>
        <Mine>
          반영하면 상품 찾기 · 대출 랭킹 · 추천 결과에 바로 나타나요.
          <br />
          판매 종료 상품은 사이트에서 빠지고, 찜 · 최근 본 · 비교 내역에는 ‘판매 종료’ 딱지로 남아요.
          <br />
          숨긴 상품은 값만 바뀌고 숨김을 유지해요.
          <br />
          반영한 뒤에도 ‘반영 이력’에서 되돌릴 수 있어요.
        </Mine>
      </ConfirmDialog>
    </Wrap>
  )
}

export default ImportDiff
