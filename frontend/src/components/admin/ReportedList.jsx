import { useEffect, useRef, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import * as productApi from '../../api/productApi'
import {
  IMPORT_SOURCE_LABEL,
  PRODUCT_STATUS_LABEL,
  REPORT_AUTO_HIDE_COUNT,
  REPORT_FILTER_OPTIONS,
  REPORT_MEMO_MAX,
  REPORT_RESULT_LABEL,
  REPORT_RESULT_OPTIONS,
  REPORT_TYPE_LABEL,
} from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { Button, InlineError, Tag, busyStyle } from '../../styles/common'
import { formatDate, formatDateTime, formatMoney, formatRateRange } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import Checkbox from '../ui/Checkbox'
import ChipGroup from '../ui/ChipGroup'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Modal from '../ui/Modal'
import Pager from '../ui/Pager'
import SearchField from '../ui/SearchField'
import PreviewFields from './PreviewFields'

// AD-07 신고 상품 관리: '상품 찾아 숨기기' / 칩 3개 (처리 대기 (기본, 우선 확인 먼저 → 미처리 많은 순, 정렬은 서버) / 처리 완료 / 숨김 중) / 상품별 줄 / 20건씩 쪽 넘김
// 줄(상품명)을 누르면 → API-61 → 상품 전체 값 창 (상품 갱신 미리 보기와 같은 표, 숨김 상품도 다 보임)
// [처리하기] (미처리 1건 이상인 줄만) → 상품 열기 (API-39 GET 상품) → 처리 창 (상품 현재 값 + 미처리 신고 목록 + 결과 + 메모 + 숨김 유지)
//   → API-39 PATCH { result, memo, keepHidden (정보 오류만), lastReportId (창에 보인 마지막 신고 번호) }
// 창 3개(상품 전체 값, 처리, 다시 보이기)와 찾아 숨기기는 이 파일 안 작은 부품: 열 때마다 새로 그려 받는 중, 오류, 보내는 중 상태를 각자 가짐
// [다시 보이기] (숨김 상품 줄) → 확인 창 → API-49 { status: ON }
// 찾아 숨기기: 상품명 검색 (API-01, 금리 탭 둘 다, 입력 멈춘 뒤 0.3초) → 고르기 → 확인 창 (메모 필수) → API-49 { status: HIDDEN }
// [CSV 내려받기]: 지금 칩의 목록 전체 (API-65, 목록과 같은 순서)
// 칩이나 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert, 바꾸는 함수에서 바꿈)
//   표가 사라졌다 다시 그려지며 높이가 출렁이는 깜빡임이 없음. 이전 목록이 없을 때(처음)만 '불러오는 중' 글 (0.3초가 넘을 때만, LoadingText)
// 401은 공통 처리(E4)가 관리자 상태를 guest로 바꿔 RequireAdmin이 /admin/login으로 보내므로 여기서 오류 화면을 그리지 않음
// 409 (같은 상품을 다른 관리자가 먼저 처리함) → 서버 문구 + 목록 다시 불러오기 / 처리, 숨기기, 다시 보이기 뒤 onChanged() (메뉴 옆 개수) / 연타 방지 (E5)
const PAGE_SIZE = 20
const SEARCH_SIZE = 10 // 찾아 숨기기 검색 결과: 금리 탭마다 10개
const LOADING = { status: 'loading', items: [], total: 0 }
const ALREADY_DONE_TEXT = '다른 관리자가 먼저 처리했거나 상품 상태가 바뀌었어요. 목록을 다시 불러왔어요'

const PRODUCT_STATUS_VARIANT = { ON: 'good', HIDDEN: 'bad', CLOSED: 'warn' }

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const SecHead = styled.div`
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

// 칩 + [CSV 내려받기] 한 줄
const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
`

// 찾아 숨기기 판: 안쪽 회색 칸
const FindBox = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 8px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--mist);
  h3 {
    font-size: var(--fs-base);
    font-weight: 800;
  }
  p {
    color: var(--cocoa);
    font-size: var(--fs-sm);
  }
`

const FindList = styled.ul`
  display: flex;
  flex-direction: column;
  list-style: none;
`

const FindRow = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--line);
  &:last-child {
    border-bottom: 0;
  }
`

const List = styled.ul`
  border-top: 2px solid var(--ink);
  list-style: none;
`

// 줄 아무 곳이나 누르면 상품 전체 값 창 (버튼은 제 동작만)
const Row = styled.li`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 16px 6px;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  &:hover {
    background: var(--mist);
  }
`

// 상품명: 키보드로도 상품 전체 값 창을 열 수 있게 버튼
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

const Name = styled.div`
  flex: 1;
  min-width: 200px;
  b {
    display: block;
    font-size: var(--fs-base);
    font-weight: 800;
    line-height: 1.4;
  }
  small {
    display: block;
    margin-top: 2px;
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
`

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
`

// 신고 수 (처리한 것 포함), 사유별 건수 (합 = 신고 수), 마지막 신고, 이전 처리
const Meta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 180px;
  color: var(--ink-2);
  font-size: var(--fs-sm);
  b {
    color: var(--ink);
    font-family: var(--f-num);
    font-weight: 800;
  }
  small {
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
`

const RowActions = styled.div`
  display: flex;
  gap: 6px;
  margin-left: auto;
`

// 관리자 목록 안 빈 상태, 안내: 테두리 없는 작은 글씨
const Status = styled.p`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 36px 20px;
  border-bottom: 1px solid var(--line);
  color: var(--cocoa);
  font-size: var(--fs-md);
  text-align: center;
`

const DialogTitle = styled.h2`
  margin-bottom: 16px;
  font-size: var(--fs-h3);
  font-weight: 800;
`

const DialogBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 20px;
`

// 상품 현재 값 표
const Kv = styled.dl`
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 6px 16px;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--mist);
  font-size: var(--fs-sm);
  dt {
    color: var(--cocoa);
    font-weight: 600;
  }
  dd {
    color: var(--ink);
    font-weight: 700;
  }
`

const ReportItems = styled.ul`
  display: flex;
  flex-direction: column;
  max-height: 220px;
  overflow-y: auto;
  border-top: 1px solid var(--line);
  list-style: none;
  li {
    padding: 10px 2px;
    border-bottom: 1px solid var(--line);
    font-size: var(--fs-sm);
  }
  p {
    margin-top: 4px;
    color: var(--ink-2);
    overflow-wrap: anywhere;
  }
  small {
    color: var(--cocoa);
    font-size: var(--fs-xs);
  }
`

const ResultDesc = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 2px;
  color: var(--cocoa);
  font-size: var(--fs-xs);
  list-style: none;
  b {
    color: var(--ink-2);
  }
`

const FieldLabel = styled.label`
  color: var(--ink-2);
  font-size: var(--fs-md);
  font-weight: 700;
`

const Textarea = styled.textarea`
  width: 100%;
  min-height: 72px;
  padding: 12px 16px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-sm);
  background: var(--paper);
  color: var(--ink);
  font: inherit;
  font-size: var(--fs-lg);
  resize: none;
`

// 글자 수: 입력칸 아래 오른쪽 끝
const Count = styled.span`
  align-self: flex-end;
  color: var(--muted);
  font-family: var(--f-num);
  font-size: var(--fs-xs);
`

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`

const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`

// 이전 처리 날짜: 'yyyy-MM-dd HH:mm' → 'MM-dd' (예: '이전 처리: 문제 없음 11-10')
const monthDay = (value) => (typeof value === 'string' ? value.slice(5, 10) : '')

// 사유별 건수 글: '금리 오류 3 · 한도 오류 1' (사유 목록 순서대로)
function typeCountsText(typeCounts) {
  const counts = typeCounts ?? {}
  return Object.keys(REPORT_TYPE_LABEL)
    .filter((type) => counts[type] > 0)
    .map((type) => `${REPORT_TYPE_LABEL[type]} ${counts[type]}`)
    .join(' · ')
}

// 메모: 앞뒤 공백을 지우고 비면 null
const toMemo = (text) => {
  const trimmed = text.trim()
  return trimmed === '' ? null : trimmed
}

// 목록 자리: 새 목록을 받는 동안 이전 결과를 그대로 두고 누를 수 없게 (inert), 0.3초가 넘으면 흐리게 (busyStyle)
const Busy = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  ${busyStyle}
`

function MemoField({ id, label, value, onChange }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea id={id} value={value} maxLength={REPORT_MEMO_MAX} onChange={(event) => onChange(event.target.value)} />
      <Count>
        {value.length}/{REPORT_MEMO_MAX}
      </Count>
    </Field>
  )
}

// 불러오기 실패 안내 + [다시 시도]
function RetryStatus({ text, onRetry }) {
  return (
    <Status>
      {text}
      <Button $size="sm" $variant="outline" onClick={onRetry}>
        다시 시도
      </Button>
    </Status>
  )
}

function StatusTag({ status }) {
  return <Tag $variant={PRODUCT_STATUS_VARIANT[status]}>{PRODUCT_STATUS_LABEL[status] ?? status}</Tag>
}

// 창을 열 때 한 번 받기 (load(id)) + 다시 시도: status loading / error / done. 401은 공통 처리(E4)에 맡겨 그대로 둠
function useLoad(load, id) {
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState({ status: 'loading', data: null })
  useEffect(() => {
    let isCancelled = false
    load(id)
      .then((data) => {
        if (!isCancelled) setState({ status: 'done', data })
      })
      .catch((err) => {
        if (!isCancelled && err.response?.status !== 401) setState({ status: 'error', data: null })
      })
    return () => {
      isCancelled = true
    }
  }, [load, id, attempt])
  const retry = () => {
    setState({ status: 'loading', data: null })
    setAttempt((count) => count + 1)
  }
  return { ...state, retry }
}

// 상품 전체 값 창 (API-61): 숨김 상품도 모든 값
function ProductValuesDialog({ item, onClose }) {
  const { status, data, retry } = useLoad(adminApi.getAdminProduct, item.productId)
  return (
    <Modal isOpen onClose={onClose} label="신고 상품 전체 값" width={720} showClose={false}>
      <DialogTitle>
        {item.productName} · {item.companyName} <StatusTag status={item.productStatus} />
      </DialogTitle>
      <DialogBody>
        {status === 'loading' && <LoadingText />}
        {status === 'error' && <RetryStatus text="상품 값을 불러오지 못했어요" onRetry={retry} />}
        {status === 'done' && <PreviewFields data={{ before: data, after: null, changedFields: [] }} />}
      </DialogBody>
      <DialogActions>
        <Button $variant="outline" onClick={onClose}>
          닫기
        </Button>
      </DialogActions>
    </Modal>
  )
}

// 처리 창 (API-39): 상품 현재 값 + 미처리 신고 + 결과 + 숨김 유지 (정보 오류만) + 메모
// onDone(알림 글): 처리 끝 / onConflict(오류): 409, 404 (다른 관리자가 먼저 처리했거나 상품이 바뀜)
function HandleDialog({ item, onDone, onConflict, onClose }) {
  const { status, data: detail, retry } = useLoad(adminApi.getReport, item.productId)
  const [result, setResult] = useState(null)
  const [memo, setMemo] = useState('')
  const [keepHidden, setKeepHidden] = useState(true)
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)
  const reports = detail?.reports ?? []
  const canSubmit = status === 'done' && reports.length > 0

  const handleSubmit = async () => {
    if (!result) {
      setError('처리 결과를 골라 주세요.')
      return
    }
    setError('')
    setIsPending(true)
    try {
      await adminApi.patchReport(item.productId, {
        result,
        memo: toMemo(memo),
        keepHidden: result === 'FIX' ? keepHidden : null,
        lastReportId: reports[reports.length - 1].reportId,
      })
      onDone(`${REPORT_RESULT_LABEL[result]}(으)로 처리했어요`)
    } catch (err) {
      const code = err.response?.status
      if (code === 409 || code === 404) onConflict(err)
      else if (code !== 401) setError(err.response?.data?.message ?? '처리하지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Modal isOpen onClose={onClose} label="신고 처리" width={560} showClose={false}>
      <DialogTitle>{item.productName} 신고 처리</DialogTitle>
      {status === 'loading' && <LoadingText />}
      {status === 'error' && <RetryStatus text="신고 내용을 불러오지 못했어요" onRetry={retry} />}
      {status === 'done' && reports.length === 0 && <Status>처리할 미처리 신고가 없어요</Status>}
      {canSubmit && (
        <DialogBody>
          <Kv>
            <dt>상태</dt>
            <dd>{PRODUCT_STATUS_LABEL[detail.productStatus] ?? detail.productStatus}</dd>
            <dt>금리</dt>
            <dd>{formatRateRange(detail.rateMin, detail.rateMax)}</dd>
            <dt>한도</dt>
            <dd>{detail.limitAmount != null ? formatMoney(detail.limitAmount) : '한도는 기관 문의'}</dd>
            <dt>기간</dt>
            <dd>{detail.termMax != null ? `최대 ${detail.termMax}개월` : '-'}</dd>
            <dt>공시 종료일</dt>
            <dd>{formatDate(detail.discloseEnd)}</dd>
            <dt>출처</dt>
            <dd>{IMPORT_SOURCE_LABEL[detail.source] ?? detail.source}</dd>
          </Kv>
          <ReportItems aria-label={`미처리 신고 ${reports.length}건`}>
            {reports.map((report) => (
              <li key={report.reportId}>
                <b>{REPORT_TYPE_LABEL[report.reportType] ?? report.reportType}</b>{' '}
                <small>
                  {formatDateTime(report.createdAt)} · {report.memberId != null ? `회원 ${report.memberId}` : '탈퇴한 회원'}
                </small>
                {report.content && <p>{report.content}</p>}
              </li>
            ))}
          </ReportItems>
          <ChipGroup
            options={REPORT_RESULT_OPTIONS}
            value={result}
            onChange={(value) => {
              setError('')
              setResult(value)
            }}
            size="sm"
            label="처리 결과"
          />
          <ResultDesc>
            {REPORT_RESULT_OPTIONS.map((option) => (
              <li key={option.value}>
                <b>{option.label}</b>: {option.desc}
              </li>
            ))}
          </ResultDesc>
          {result === 'FIX' && (
            <Checkbox checked={keepHidden} onChange={setKeepHidden} label="숨김 유지" description="출처 정보가 고쳐질 때까지 숨겨 둬요" />
          )}
          <MemoField id="report-handle-memo" label="메모 (관리자끼리만 봐요)" value={memo} onChange={setMemo} />
          <InlineError>{error}</InlineError>
        </DialogBody>
      )}
      <DialogActions>
        <Button $variant="outline" onClick={onClose}>
          취소
        </Button>
        {canSubmit && (
          <Button onClick={handleSubmit} disabled={isPending}>
            처리하기
          </Button>
        )}
      </DialogActions>
    </Modal>
  )
}

// 다시 보이기 확인 창 (API-49 { status: ON })
function ShowDialog({ item, onDone, onConflict, onClose }) {
  const showToast = useUiStore((state) => state.showToast)
  const [isPending, setIsPending] = useState(false)

  const handleShow = async () => {
    setIsPending(true)
    try {
      await adminApi.patchProductStatus(item.productId, { status: 'ON' })
      onDone('다시 보이게 했어요. 반영 이력에 남아요')
    } catch (err) {
      const code = err.response?.status
      if (code === 409 || code === 404) onConflict(err)
      else {
        onClose()
        if (code !== 401) showToast(err.response?.data?.message ?? '다시 보이게 하지 못했어요. 다시 시도해 주세요')
      }
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Modal isOpen onClose={onClose} label="다시 보이기" width={460} showClose={false}>
      <DialogTitle>{item.productName}을(를) 다시 보이게 할까요?</DialogTitle>
      <DialogBody>
        <p>사이트에 다시 보여요. 반영 이력에 남아 되돌릴 수 있어요.</p>
      </DialogBody>
      <DialogActions>
        <Button $variant="outline" onClick={onClose}>
          취소
        </Button>
        <Button onClick={handleShow} disabled={isPending}>
          다시 보이기
        </Button>
      </DialogActions>
    </Modal>
  )
}

// 상품 찾아 숨기기: 상품명 검색 (API-01, 금리 탭 둘 다) → [숨기기] → 확인 창 (이유 필수) → API-49 { status: HIDDEN }
function HideFinder({ onDone, onConflict }) {
  const showToast = useUiStore((state) => state.showToast)
  const [query, setQuery] = useState('')
  // 찾은 상품 (null이면 검색 전), 고른 상품 확인 창 { product, memo } (null이면 닫힘)
  const [found, setFound] = useState(null)
  const [target, setTarget] = useState(null)
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)
  const searchSeq = useRef(0)

  // 금리 탭 둘 다(숫자, 기관 문의)에서 찾아 합침. 늦게 온 이전 검색 결과는 버림
  const handleSearch = async (text) => {
    const seq = searchSeq.current + 1
    searchSeq.current = seq
    if (text === '') {
      setFound(null)
      return
    }
    try {
      const [num, memo] = await Promise.all(
        ['NUM', 'MEMO'].map((rt) => productApi.getProducts({ q: text, rt, page: 1, size: SEARCH_SIZE })),
      )
      if (searchSeq.current === seq) setFound([...(num?.list ?? []), ...(memo?.list ?? [])])
    } catch (err) {
      if (searchSeq.current === seq && err.response?.status !== 401) {
        setFound([])
        showToast('상품을 찾지 못했어요. 다시 시도해 주세요')
      }
    }
  }

  const handleHide = async () => {
    const memo = toMemo(target.memo)
    if (!memo) {
      setError('숨기는 이유를 적어 주세요.')
      return
    }
    setError('')
    setIsPending(true)
    try {
      await adminApi.patchProductStatus(target.product.productId, { status: 'HIDDEN', memo })
      setTarget(null)
      setQuery('')
      setFound(null)
      onDone('숨겼어요. 반영 이력에 남아요')
    } catch (err) {
      const code = err.response?.status
      if (code === 409 || code === 404) {
        setTarget(null)
        onConflict(err)
      } else if (code !== 401) {
        setError(err.response?.data?.message ?? '숨기지 못했어요. 다시 시도해 주세요')
      }
    } finally {
      setIsPending(false)
    }
  }

  return (
    <>
      <FindBox>
        <h3>상품 찾아 숨기기</h3>
        <p>신고가 들어오기 전에 이상한 상품을 발견했으면 찾아서 숨길 수 있어요. 게시 중인 상품만 찾아져요.</p>
        <SearchField
          value={query}
          onChange={setQuery}
          onSearch={handleSearch}
          placeholder="상품명이나 기관 이름을 입력하세요"
          label="숨길 상품 찾기"
        />
        {found !== null &&
          (found.length === 0 ? (
            <p>찾는 상품이 없어요</p>
          ) : (
            <FindList aria-label="찾은 상품">
              {found.map((product) => (
                <FindRow key={product.productId}>
                  <Name>
                    <b>{product.productName}</b>
                    <small>{product.companyName}</small>
                  </Name>
                  <Button
                    $size="sm"
                    $variant="outline"
                    onClick={() => {
                      setError('')
                      setTarget({ product, memo: '' })
                    }}
                  >
                    숨기기
                  </Button>
                </FindRow>
              ))}
            </FindList>
          ))}
      </FindBox>

      <Modal isOpen={target !== null} onClose={() => setTarget(null)} label="상품 숨기기" width={460} showClose={false}>
        {target !== null && (
          <>
            <DialogTitle>{target.product.productName}을(를) 숨길까요?</DialogTitle>
            <DialogBody>
              <p>사이트에서 보이지 않게 돼요. 반영 이력에 남아 되돌릴 수 있어요.</p>
              <MemoField
                id="report-hide-memo"
                label="숨기는 이유 (필수, 관리자끼리만 봐요)"
                value={target.memo}
                onChange={(value) => setTarget((prev) => ({ ...prev, memo: value }))}
              />
              <InlineError>{error}</InlineError>
            </DialogBody>
            <DialogActions>
              <Button $variant="outline" onClick={() => setTarget(null)}>
                취소
              </Button>
              <Button onClick={handleHide} disabled={isPending}>
                숨기기
              </Button>
            </DialogActions>
          </>
        )}
      </Modal>
    </>
  )
}

function ReportedList({ onChanged }) {
  const showToast = useUiStore((state) => state.showToast)
  const [filter, setFilter] = useState(REPORT_FILTER_OPTIONS[0].value)
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  // 목록: status loading / error / done
  const [result, setResult] = useState(LOADING)
  // 열린 창의 줄 (null이면 닫힘): 상품 전체 값, 처리, 다시 보이기
  const [viewItem, setViewItem] = useState(null)
  const [handleItem, setHandleItem] = useState(null)
  const [showItem, setShowItem] = useState(null)
  const [isDownloading, setIsDownloading] = useState(false)

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getReports({ filter, page })
      .then((data) => {
        if (isCancelled) return
        const total = data?.total ?? 0
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        // 처리해서 지금 쪽이 비었으면 마지막 쪽으로
        if (page > lastPage) {
          setResult(toLoading)
          setPage(lastPage)
          return
        }
        setResult({ status: 'done', items: data?.products ?? [], total })
      })
      .catch((err) => {
        // 401은 공통 처리(E4)가 로그인 화면으로 보냄
        if (!isCancelled && err.response?.status !== 401) setResult({ ...LOADING, status: 'error' })
      })
    return () => {
      isCancelled = true
    }
  }, [filter, page, attempt])

  const reload = () => {
    setResult(toLoading)
    setAttempt((count) => count + 1)
  }

  // 칩, 쪽을 바꾸는 순간 '불러오는 중' (새 목록을 받기 전에 이전 줄, 버튼이 눌리지 않게)
  // 같은 칩, 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handleFilter = (value) => {
    if (value === filter) return
    setResult(toLoading)
    setFilter(value)
    setPage(1)
  }

  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setPage(value)
  }

  // 처리, 다시 보이기, 숨기기가 끝나면: 알림 + 목록 다시 + 메뉴 개수
  const finish = (message) => {
    showToast(message)
    reload()
    onChanged()
  }

  // 409, 404: 다른 관리자가 같은 상품을 먼저 처리했거나 상품이 바뀜 → 안내 + 다시 불러오기
  const handleConflict = (err) => {
    if (err.response?.data?.code === 'UNHANDLED_REPORTS') {
      showToast('미처리 신고를 먼저 처리해 주세요')
      return
    }
    finish(ALREADY_DONE_TEXT)
  }

  // 창(처리, 다시 보이기)을 닫고 끝 처리 또는 충돌 처리
  const closeThen = (close) => ({
    onDone: (message) => {
      close(null)
      finish(message)
    },
    onConflict: (err) => {
      close(null)
      handleConflict(err)
    },
  })

  // 줄 클릭: 줄 안 버튼(상품명, 처리하기, 다시 보이기)은 제 동작만
  const handleRowClick = (event, item) => {
    if (event.target.closest('button')) return
    setViewItem(item)
  }

  // 지금 칩의 목록 전체를 CSV로 (API-65)
  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await adminApi.downloadReportsCsv(filter)
    } catch (err) {
      if (err.response?.status !== 401) showToast('내려받지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsDownloading(false)
    }
  }

  // 이전 결과(빈 목록 포함)를 보여 주고 있었으면 받는 동안 그대로 흐리게 (처음 열 때만 불러오는 중 글)
  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = <RetryStatus text="신고 상품 목록을 불러오지 못했어요" onRetry={reload} />
  } else if (result.items.length === 0) {
    body = <Status>이 칩에 해당하는 상품이 없어요</Status>
  } else {
    body = (
      <List aria-label="신고 상품">
        {result.items.map((item) => {
          const isOver = item.receivedCount >= REPORT_AUTO_HIDE_COUNT
          return (
            <Row key={item.productId} onClick={(event) => handleRowClick(event, item)}>
              <Name>
                <NameButton type="button" onClick={() => setViewItem(item)}>
                  {item.productName}
                </NameButton>
                <small>{item.companyName}</small>
                <Tags>
                  <StatusTag status={item.productStatus} />
                  {item.priority && <Tag $variant="bad">우선 확인</Tag>}
                  {item.graceDaysLeft != null && (
                    <Tag $variant="warn">{isOver ? `유예 중, 신고 ${REPORT_AUTO_HIDE_COUNT}건 이상` : `유예 중 ${item.graceDaysLeft}일 남음`}</Tag>
                  )}
                </Tags>
              </Name>
              <Meta>
                <span>
                  신고 수 <b>{item.totalCount}</b>건
                </span>
                {item.totalCount > 0 && <small>{typeCountsText(item.typeCounts)}</small>}
                {item.lastReportedAt && <small>마지막 신고 {formatDateTime(item.lastReportedAt)}</small>}
                {item.lastResult && (
                  <small>
                    이전 처리: {REPORT_RESULT_LABEL[item.lastResult]} {monthDay(item.lastHandledAt)}
                  </small>
                )}
              </Meta>
              <RowActions>
                {item.receivedCount > 0 && (
                  <Button $size="sm" onClick={() => setHandleItem(item)}>
                    처리하기
                  </Button>
                )}
                {filter === 'HIDDEN' && item.productStatus === 'HIDDEN' && (
                  <Button $size="sm" $variant="outline" onClick={() => setShowItem(item)}>
                    다시 보이기
                  </Button>
                )}
              </RowActions>
            </Row>
          )
        })}
      </List>
    )
  }

  return (
    <Wrap aria-labelledby="reported-title">
      <SecHead>
        <h2 id="reported-title">신고 상품 관리</h2>
        <p>회원이 신고한 상품을 확인하고 처리해요. 신고가 {REPORT_AUTO_HIDE_COUNT}건 이상 쌓이면 상품이 자동으로 숨겨지고, 숨길지 다시 보일지는 '처리 대기'에서 정해요. (처리한 신고는 다시 세지 않아요)</p>
      </SecHead>

      <HideFinder onDone={finish} onConflict={handleConflict} />

      <Tools>
        <ChipGroup options={REPORT_FILTER_OPTIONS} value={filter} onChange={handleFilter} size="sm" label="신고 상품 칩" />
        <Button $size="sm" $variant="outline" onClick={handleDownload} disabled={isDownloading}>
          <Icon name="doc" size={14} />
          CSV 내려받기
        </Button>
      </Tools>
      <Busy $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </Busy>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="신고 상품 목록 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />

      {viewItem && <ProductValuesDialog key={viewItem.productId} item={viewItem} onClose={() => setViewItem(null)} />}
      {handleItem && (
        <HandleDialog key={handleItem.productId} item={handleItem} {...closeThen(setHandleItem)} onClose={() => setHandleItem(null)} />
      )}
      {showItem && <ShowDialog key={showItem.productId} item={showItem} {...closeThen(setShowItem)} onClose={() => setShowItem(null)} />}
    </Wrap>
  )
}

export default ReportedList
