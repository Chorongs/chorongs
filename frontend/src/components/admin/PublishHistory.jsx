import { useEffect, useState } from 'react'
import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { HISTORY_ACTION_TYPE_LABEL, IMPORT_SOURCE_LABEL, PRODUCT_STATUS_LABEL, SNAPSHOT_CHANGE_LABEL } from '../../constants/options'
import useUiStore from '../../store/useUiStore'
import { Button, EmptyBox, InlineError, Tag, busyStyle } from '../../styles/common'
import { formatDateTime, labelOf } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import ConfirmDialog from '../common/ConfirmDialog'
import SectionHeader from '../common/SectionHeader'
import ChipGroup from '../ui/ChipGroup'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import Modal from '../ui/Modal'
import Pager from '../ui/Pager'
import { AdminItem, AdminList } from './AdminList'
import PreviewFields from './PreviewFields'

// AD-06 반영 이력: 종류 칩 (전체 + 6종) / 최신순 12건씩 쪽 넘김 (Pager, E7, PageInfo) / v번호, 언제, 종류, 무엇, 누가 ('자동', '탈퇴한 관리자' 포함) / '이 시점으로'
// 줄 (MY 줄 모양): 맨 위 종류 딱지 줄 / 위 'v번호, 무엇' / 아래 언제, 누가, 메모 / 오른쪽 [이 시점으로] (맨 위 최신이면 '지금 상태'). 줄을 누르면 바뀐 상품 창
// 줄을 누르면 → API-62 → 그 기록에서 바뀐 상품 창 (20개씩) → 상품을 누르면 API-63 + API-61 → 바뀌기 전 | 지금 표 (상품 갱신 미리 보기 표)
//   숨기기, 다시 보이기, 자동 판매 종료처럼 상태만 바뀐 기록은 '상품 상태: 바뀌기 전 → 지금' 한 줄만
// 칩이나 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert, 바꾸는 함수에서 바꿈)
//   표가 사라졌다 다시 그려지며 높이가 출렁이는 깜빡임이 없음. 이전 목록이 없을 때(처음)만 '불러오는 중' 글 (0.3초가 넘을 때만, LoadingText)
// '이 시점으로' → 되돌리기 미리보기 (API-54) → 확인 창 ('이 시점 이후 n건이 취소돼요, 상품 m개가 바뀌어요' + 종료일 지난 상품 안내 + 미처리 신고 안내)
//   → API-36 { historyId, baseVersion (미리보기 응답 값) } → 다시 불러오기 + 알림 + onChanged() (현황)
// 되돌리기도 새 이력으로 남음 (이력 안 지움) / 신고 처리, 자동 판매 종료 확인 기록은 되돌리지 않음 (상품 상태만)
// [CSV 내려받기]: 지금 칩의 이력 전체 (API-65)
// 미리보기, 되돌리기 409 CONFLICT → 서버 문구 ('되돌릴 변경이 없어요', 지금 마지막 이력) / 409 VERSION_CONFLICT (미리보기 뒤 새 이력이 생김) → 안내 + 다시 불러오기 / 404 → 다시 불러오기
// 데이터 서버가 꺼짐(503) → 되돌리기, 상품 값(API-61) 모두 관계자 안내 (adminErrorText) / 코드 값은 이름 표에 없으면 '기타' (labelOf)
// HistoryResponseDTO: historyId (= 버전), adminId (null 자동), adminName (null 탈퇴한 관리자), actionType, targetHistoryId, source, addedCount, changedCount, removedCount, memo, updatedAt, canRollback
const ACTION_VARIANT = { INIT: 'default', PUBLISH: 'acc', AUTO_CLOSE: 'warn', HIDE: 'bad', SHOW: 'good', ROLLBACK: 'default' }

const CHIP_OPTIONS = [{ value: 'ALL', label: '전체' }, ...Object.entries(HISTORY_ACTION_TYPE_LABEL).map(([value, label]) => ({ value, label }))]

const PAGE_SIZE = 12 // 한 쪽 12건 (서버 ADMIN-05와 같음)

const Wrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const DialogTitle = styled.h2`
  margin-bottom: 16px;
  font-size: var(--fs-h3);
  font-weight: 800;
`

const DialogBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 20px;
  color: var(--ink-2);
  font-size: var(--fs-md);
`

const Mine = styled.p`
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  line-height: 1.6;
  b {
    color: var(--ink);
  }
`

const Warn = styled.p`
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--warn-soft);
  color: var(--warn);
  font-weight: 600;
  line-height: 1.6;
`

const DialogActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
`

// 목록 자리: 새 목록을 받는 동안 이전 결과를 그대로 두고 누를 수 없게 (inert), 0.3초가 넘으면 흐리게 (busyStyle)
const Busy = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  ${busyStyle}
`

const StatusLine = styled.p`
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--mist);
  color: var(--ink-2);
  font-size: var(--fs-md);
  b {
    color: var(--ink);
  }
`

const DETAIL_PAGE_SIZE = 20 // 바뀐 상품 창 한 쪽 (받은 목록을 화면에서 나눔)
const DETAIL_LABELS = { before: '바뀌기 전', after: '지금' }
const CHANGE_VARIANT = { ADD: 'good', CHANGE: 'acc', REMOVE: 'default', HIDE: 'bad', SHOW: 'good' }

// 바뀌기 전 값 JSON 글 → 객체 (없거나 읽을 수 없으면 null)
function parseBefore(text) {
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

// 누가: adminId 없으면 '자동', 이름 없으면 '탈퇴한 관리자'
function actorText(item) {
  if (item.adminId === null || item.adminId === undefined) return '자동'
  return item.adminName ?? '탈퇴한 관리자'
}

// 무엇: 종류별 수 글
// 출처 글: 'KINFA,FSS'처럼 여러 개면 나눠서 이름으로 ('서민금융진흥원, 금융감독원')
const sourceText = (source) =>
  source
    .split(',')
    .map((code) => labelOf(IMPORT_SOURCE_LABEL, code))
    .join(', ')

function whatText(item) {
  const added = item.addedCount ?? 0
  const changed = item.changedCount ?? 0
  const removed = item.removedCount ?? 0
  switch (item.actionType) {
    case 'INIT':
      return `상품 ${added}개`
    case 'PUBLISH':
      return `신규 ${added}, 변경 ${changed}, 판매 종료 ${removed}${item.source ? `, ${sourceText(item.source)}` : ''}`
    case 'AUTO_CLOSE':
      return `상품 ${removed}개 판매 종료 (공시 종료일 지남)`
    case 'HIDE':
      return `상품 ${changed}개 숨김`
    case 'SHOW':
      return `상품 ${changed}개 다시 보임`
    case 'ROLLBACK':
      return `v${item.targetHistoryId ?? '-'} 시점으로 되돌림, 상품 ${changed}개`
    default:
      return ''
  }
}

function PublishHistory({ onChanged }) {
  const showToast = useUiStore((state) => state.showToast)
  const [actionType, setActionType] = useState('ALL')
  const [page, setPage] = useState(1)
  // 목록: status loading / error / done, total = 이 칩의 전체 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [attempt, setAttempt] = useState(0)
  // '이 시점으로' 누른 뒤 미리보기 결과 { item, preview } (null이면 확인 창 닫힘)
  const [target, setTarget] = useState(null)
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState('')
  // 바뀐 상품 창: { item (이력 줄), status, products, page, product (고른 상품 { row, status, before, now }) } (null이면 닫힘)
  const [detail, setDetail] = useState(null)
  const [isDownloading, setIsDownloading] = useState(false)

  // 지금 칩의 이력 전체를 CSV로 (API-65)
  const handleDownload = async () => {
    setIsDownloading(true)
    try {
      await adminApi.downloadVersionsCsv(actionType === 'ALL' ? undefined : actionType)
    } catch (err) {
      if (err.response?.status !== 401) showToast('내려받지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsDownloading(false)
    }
  }

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getVersions({ actionType: actionType === 'ALL' ? undefined : actionType, page })
      .then((data) => {
        if (isCancelled) return
        const total = data?.total ?? 0
        const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE))
        // 지금 쪽이 비었으면 마지막 쪽으로
        if (page > lastPage) {
          setResult(toLoading)
          setPage(lastPage)
          return
        }
        setResult({ status: 'done', items: data?.list ?? [], total })
      })
      .catch((err) => {
        // 401은 공통 처리(E4)가 관리자 상태를 guest로 바꿔 RequireAdmin이 /admin/login으로 보내므로 여기서 오류 화면을 그리지 않음
        if (!isCancelled && err.response?.status !== 401) setResult({ status: 'error', items: [], total: 0 })
      })
    return () => {
      isCancelled = true
    }
  }, [actionType, page, attempt])

  const reload = () => {
    setResult(toLoading)
    setAttempt((count) => count + 1)
  }

  // 칩, 쪽을 바꾸는 순간 '불러오는 중'. 같은 칩, 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handleActionType = (value) => {
    if (value === actionType) return
    setResult(toLoading)
    setActionType(value)
    setPage(1)
  }

  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setPage(value)
  }

  // ---- 바뀐 상품 창 (API-62 목록, API-63 + API-61 상품 1개). 늦게 온 응답이 다른 이력, 상품의 창을 덮지 않게 같은 번호일 때만 넣음 ----
  const handleOpenDetail = async (item) => {
    setDetail({ item, status: 'loading', products: [], page: 1, product: null })
    try {
      const products = await adminApi.getVersionProducts(item.historyId)
      setDetail((prev) =>
        prev?.item.historyId === item.historyId ? { ...prev, status: 'done', products: products ?? [] } : prev,
      )
    } catch (err) {
      if (err.response?.status === 401) return
      setDetail((prev) => (prev?.item.historyId === item.historyId ? { ...prev, status: 'error' } : prev))
    }
  }

  // 상품 1개: 바뀌기 전 값(API-63)과 지금 값(API-61)을 같이 받음
  const handleOpenProduct = async (row) => {
    const historyId = detail.item.historyId
    const isSame = (prev) => prev?.item.historyId === historyId && prev.product?.row.productId === row.productId
    setDetail((prev) => ({ ...prev, product: { row, status: 'loading', before: null, now: null } }))
    try {
      const [one, now] = await Promise.all([
        adminApi.getVersionProduct(historyId, row.productId),
        adminApi.getAdminProduct(row.productId),
      ])
      const before = parseBefore(one?.beforeData)
      setDetail((prev) => (isSame(prev) ? { ...prev, product: { ...prev.product, status: 'done', before, now } } : prev))
    } catch (err) {
      if (err.response?.status === 401) return
      const isDown = adminApi.isServiceDown(err)
      setDetail((prev) => (isSame(prev) ? { ...prev, product: { ...prev.product, status: 'error', isDown } } : prev))
    }
  }

  // '이 시점으로': 미리보기(API-54)를 받은 뒤 확인 창
  const handlePreview = async (item) => {
    setError('')
    setIsPending(true)
    try {
      const preview = await adminApi.getRollbackPreview(item.historyId)
      setTarget({ item, preview })
    } catch (err) {
      const code = err.response?.status
      if (code === 409 || code === 404) {
        showToast(err.response.data?.message ?? '되돌릴 변경이 없어요. 목록을 다시 불러와요')
        reload()
      } else if (code !== 401) {
        showToast('되돌리기 정보를 불러오지 못했어요. 다시 시도해 주세요')
      }
    } finally {
      setIsPending(false)
    }
  }

  const handleRollback = async () => {
    setError('')
    setIsPending(true)
    try {
      const data = await adminApi.postRollback({ historyId: target.item.historyId, baseVersion: target.preview.baseVersion })
      showToast(`v${target.item.historyId} 시점으로 되돌렸어요 (새 버전 v${data?.version ?? '-'})`)
      setTarget(null)
      reload()
      onChanged()
    } catch (err) {
      const code = err.response?.status
      const errorCode = err.response?.data?.code
      if (code === 409 && errorCode === 'VERSION_CONFLICT') {
        setTarget(null)
        showToast('그사이 상품에 다른 변경(반영, 숨기기 등)이 생겼어요. 목록을 다시 불러왔으니 확인한 뒤 되돌려 주세요')
        reload()
        onChanged()
      } else if (code === 409 || code === 404) {
        setTarget(null)
        showToast(err.response.data?.message ?? '되돌릴 변경이 없어요. 목록을 다시 불러와요')
        reload()
      } else if (code !== 401) {
        setError(adminApi.adminErrorText(err, '되돌리지 못했어요. 다시 시도해 주세요'))
      }
    } finally {
      setIsPending(false)
    }
  }

  // 이전 결과(빈 목록 포함)를 보여 주고 있었으면 받는 동안 그대로 흐리게 (처음 열 때만 불러오는 중 글)
  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = (
      <EmptyBox>
        반영 이력을 불러오지 못했어요
        <Button $size="sm" $variant="outline" onClick={reload}>
          다시 시도
        </Button>
      </EmptyBox>
    )
  } else if (result.items.length === 0) {
    body = <EmptyBox>반영 이력이 없어요</EmptyBox>
  } else {
    body = (
      <AdminList label="반영 이력">
        {result.items.map((item, index) => (
          <AdminItem
            key={item.historyId}
            onClick={() => handleOpenDetail(item)}
            main={`v${item.historyId}, ${whatText(item)}`}
            tags={<Tag $variant={ACTION_VARIANT[item.actionType]}>{labelOf(HISTORY_ACTION_TYPE_LABEL, item.actionType)}</Tag>}
            sub={[formatDateTime(item.updatedAt), actorText(item), item.memo].filter(Boolean).join(', ')}
            action={
              item.canRollback ? (
                <Button $size="sm" $variant="outline" onClick={() => handlePreview(item)} disabled={isPending}>
                  이 시점으로
                </Button>
              ) : (
                index === 0 && page === 1 && actionType === 'ALL' && <Tag $variant="good">지금 상태</Tag>
              )
            }
          />
        ))}
      </AdminList>
    )
  }

  const preview = target?.preview

  // 바뀐 상품 창 몸통: 상품을 골랐으면 그 상품의 바뀌기 전 | 지금, 아니면 상품 목록 (20개씩)
  let detailBody = null
  if (detail?.product) {
    const { row, status, before, now } = detail.product
    const isStatusOnly = before !== null && !('product_name' in before)
    detailBody = (
      <>
        <p>
          <Tag $variant={CHANGE_VARIANT[row.changeType]}>{labelOf(SNAPSHOT_CHANGE_LABEL, row.changeType)}</Tag>{' '}
          <b>{row.productName ?? '(상품 없음)'}</b> <small>{row.companyName}</small>
        </p>
        {status === 'loading' && <LoadingText />}
        {status === 'error' && (
          <EmptyBox>
            {detail.product.isDown ? `상품 값을 불러오지 못했어요. ${adminApi.SERVICE_DOWN_TEXT}` : '상품 값을 불러오지 못했어요'}
            <Button $size="sm" $variant="outline" onClick={() => handleOpenProduct(row)}>
              다시 시도
            </Button>
          </EmptyBox>
        )}
        {status === 'done' && (
          <>
            {before?.product_status && (
              <StatusLine>
                상품 상태: 바뀌기 전 <b>{labelOf(PRODUCT_STATUS_LABEL, before.product_status)}</b> → 지금{' '}
                <b>{labelOf(PRODUCT_STATUS_LABEL, row.productStatus)}</b>
              </StatusLine>
            )}
            {before === null && <StatusLine>이 반영에서 새로 추가된 상품이에요</StatusLine>}
            {!isStatusOnly && <PreviewFields data={{ before, after: now }} labels={DETAIL_LABELS} />}
            <small>‘지금’은 오늘 값이에요. 이 기록 뒤에 또 바뀌었으면 그 값이 보여요.</small>
          </>
        )}
      </>
    )
  } else if (detail) {
    const pageProducts = detail.products.slice((detail.page - 1) * DETAIL_PAGE_SIZE, detail.page * DETAIL_PAGE_SIZE)
    if (detail.status === 'loading') detailBody = <LoadingText />
    else if (detail.status === 'error') {
      detailBody = (
        <EmptyBox>
          바뀐 상품을 불러오지 못했어요
          <Button $size="sm" $variant="outline" onClick={() => handleOpenDetail(detail.item)}>
            다시 시도
          </Button>
        </EmptyBox>
      )
    } else if (detail.products.length === 0) {
      detailBody = (
        <EmptyBox>
          {detail.item.actionType === 'INIT'
            ? '첫 상품 게시는 상품을 한 번에 넣은 기록이라 상품별로 남긴 내용이 없어요'
            : '이 기록에는 상품별로 남긴 내용이 없어요'}
        </EmptyBox>
      )
    }
    else {
      detailBody = (
        <>
          <p>상품을 누르면 바뀌기 전 값과 지금 값을 비교해 볼 수 있어요.</p>
          <AdminList label="바뀐 상품">
            {pageProducts.map((row) => (
              <AdminItem
                key={row.productId}
                onClick={() => handleOpenProduct(row)}
                main={row.productName ?? '(상품 없음)'}
                sub={row.companyName}
                action={<Tag $variant={CHANGE_VARIANT[row.changeType]}>{labelOf(SNAPSHOT_CHANGE_LABEL, row.changeType)}</Tag>}
              />
            ))}
          </AdminList>
          <Pager
            page={detail.page}
            pageCount={Math.ceil(detail.products.length / DETAIL_PAGE_SIZE)}
            onChange={(value) => setDetail((prev) => ({ ...prev, page: value }))}
            label="바뀐 상품 쪽"
          />
        </>
      )
    }
  }

  return (
    <Wrap>
      <SectionHeader
        title="반영 이력"
        description="반영, 자동 판매 종료, 숨기기, 다시 보이기, 다시 게시, 되돌리기를 모두 여기에 남겨요. 원하는 시점을 골라 그때 상태로 되돌릴 수 있어요. 버전 번호(v)는 기록마다 붙는 고유 번호라 중간 번호가 비어 있을 수 있어요."
        size="md"
      >
        <Button $size="sm" $variant="outline" onClick={handleDownload} disabled={isDownloading}>
          <Icon name="doc" size={14} />
          CSV 내려받기
        </Button>
      </SectionHeader>
      <ChipGroup options={CHIP_OPTIONS} value={actionType} onChange={handleActionType} size="sm" label="종류" />
      <Busy $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </Busy>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="반영 이력 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />

      <Modal isOpen={detail !== null} onClose={() => setDetail(null)} label="이 기록에서 바뀐 상품" width={720} showClose={false}>
        {detail !== null && (
          <>
            <DialogTitle>
              v{detail.item.historyId} {labelOf(HISTORY_ACTION_TYPE_LABEL, detail.item.actionType)}
              {detail.products.length > 0 && `, 바뀐 상품 ${detail.products.length}개`}
            </DialogTitle>
            <DialogBody>{detailBody}</DialogBody>
            <DialogActions>
              {detail.product && (
                <Button $variant="outline" onClick={() => setDetail((prev) => ({ ...prev, product: null }))}>
                  목록으로
                </Button>
              )}
              <Button $variant="outline" onClick={() => setDetail(null)}>
                닫기
              </Button>
            </DialogActions>
          </>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={target !== null}
        onClose={() => setTarget(null)}
        label="이 시점으로 되돌리기"
        title={target !== null ? `v${target.item.historyId} 시점으로 되돌릴까요?` : ''}
        titleSize="lg"
        confirmLabel="되돌리기"
        onConfirm={handleRollback}
        isConfirmDisabled={isPending}
        width={480}
      >
        {target !== null && (
          <DialogBody>
            <Mine>
              이 시점 이후 <b>{preview.cancelCount ?? 0}건</b>이 취소돼요. 상품 <b>{preview.changedProductCount ?? 0}개</b>가 바뀌어요.
            </Mine>
            <p>종료일이 지난 상품은 다음 자동 판매 종료 때 다시 판매 종료돼요. 되돌리기도 새 이력으로 남아요.</p>
            {preview.unhiddenReportCount > 0 && (
              <Warn>
                미처리 신고 {preview.unhiddenReportCount}건이 남아 있어요. 다음 신고가 들어오면 다시 숨겨져요. 신고 상품 관리에서 처리해 주세요.
              </Warn>
            )}
            <InlineError>{error}</InlineError>
          </DialogBody>
        )}
      </ConfirmDialog>
    </Wrap>
  )
}

export default PublishHistory
