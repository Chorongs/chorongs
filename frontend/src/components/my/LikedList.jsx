import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import * as myApi from '../../api/myApi'
import useMyStore from '../../store/useMyStore'
import { useRecommendStore } from '../../store/useRecommendStore'
import useUiStore from '../../store/useUiStore'
import { Button } from '../../styles/common'
import { toLoading } from '../../utils/loadingState'
import ProductRow from '../common/ProductRow'
import MySection, { ProductStatusTag } from './MySection'

// MY-04 찜한 대출 (최대 30개): 상품 목록, 쪽 나눔 (E7) / 빈 상태 '맞춤 추천 받기'
// 지우기는 다른 MY 목록과 같이 [선택 삭제] [전체 삭제] (MY-03, 기록 이름 '찜'). 줄 X는 없음: 줄의 하트(LikeButton)가 한 개 지우기
// [선택 삭제]로 고른 상품: 아직 찜 상태면 찜 취소(API-20 DELETE 한 건, 상단 찜 개수도 같이 줄어듦), 하트로 이미 취소한 상품은 목록에서만 뺌
// [전체 삭제]: API-20 DELETE 전체 → 목록 비움 + 상단 찜 개수 0
// 판매 종료 → '판매 종료', 숨긴 상품 → '지금은 볼 수 없는 상품' 딱지 (목록에서 빼지 않음)
// 찜 목록 응답은 공통 PageInfo { list, total, page, size }
// '맞춤 추천 받기'는 LY-05 '캐링 추천'과 같음: 추천받기 전이면 추천 창, 받은 뒤면 /recommend (hasResult = useRecommendStore result 유무)
const PAGE_SIZE = 20

const StatusLine = styled.div`
  display: flex;
  gap: 6px;
`

function LikedList() {
  const openRecommend = useUiStore((state) => state.openRecommend)
  const showToast = useUiStore((state) => state.showToast)
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })
  const [isMoreLoading, setIsMoreLoading] = useState(false)
  const hasResult = useRecommendStore((state) => state.result !== null)

  // page: 보여 줄 쪽 수. [더 보기]도 1쪽부터 page x PAGE_SIZE개를 다시 받아 바꿈
  //   (찜을 취소하면 서버 목록이 앞으로 당겨져, 다음 쪽만 받으면 한 개씩 건너뛰게 됨. 찜은 최대 30개라 다시 받아도 적음)
  useEffect(() => {
    let isCancelled = false
    myApi
      .getLikes({ page: 1, size: page * PAGE_SIZE })
      .then((data) => {
        if (isCancelled) return
        setResult({ status: 'done', items: data?.list ?? [], total: data?.total ?? 0 })
      })
      .catch(() => {
        if (isCancelled) return
        // [더 보기] 실패는 받은 목록을 그대로 두고 알림 ([더 보기]를 다시 누를 수 있음)
        if (page === 1) setResult({ status: 'error', items: [], total: 0 })
        else showToast('더 불러오지 못했어요. 다시 시도해 주세요')
      })
      .finally(() => {
        if (!isCancelled) setIsMoreLoading(false)
      })
    return () => {
      isCancelled = true
    }
  }, [page, attempt, showToast])

  // 다시 받기 ([다시 시도], 이미 취소된 찜을 취소하려 했을 때, 탭으로 돌아왔을 때): 지금 보여 주는 쪽 수만큼 다시, 보여 준 목록이 있으면 받는 동안 흐리게 남김
  // 상단 찜 개수(ST-02)도 서버와 다시 맞춤
  const reload = () => {
    setResult(toLoading)
    setAttempt((count) => count + 1)
    useMyStore.getState().loadLikes()
  }

  const handleMore = () => {
    setIsMoreLoading(true)
    setPage((current) => current + 1)
  }

  const handleRemove = async (item) => {
    const id = item.product.productId
    const { likedIds, toggleLike } = useMyStore.getState()
    if (likedIds.includes(id)) await toggleLike(id)
    setResult((prev) => ({
      ...prev,
      items: prev.items.filter((one) => one.product.productId !== id),
      total: Math.max(0, prev.total - 1),
    }))
  }

  // [전체 삭제] (API-20 DELETE 전체): 목록과 상단 찜 개수(ST-02)를 함께 비움
  const handleClearAll = async () => {
    await myApi.deleteLikes()
    useMyStore.setState({ likedIds: [] })
    setResult({ status: 'done', items: [], total: 0 })
  }

  // 추천받기 전이면 추천 창 열기, 받은 뒤면 /recommend 이동 (LY-05)
  const handleRecommend = () => {
    if (hasResult) navigate('/recommend')
    else openRecommend()
  }

  return (
    <MySection
      title="찜한 대출"
      itemName="찜"
      description="찜은 30개까지 할 수 있어요."
      status={result.status}
      hasShown={result.hasShown}
      onRetry={reload}
      onReload={reload}
      items={result.items}
      getKey={(item) => item.product.productId}
      getItemLabel={(item) => item.product.productName}
      onRemove={handleRemove}
      onClearAll={handleClearAll}
      hasRowRemove={false}
      renderItem={(item) => (
        <>
          <StatusLine>
            <ProductStatusTag product={item.product} />
          </StatusLine>
          <ProductRow product={item.product} />
        </>
      )}
      emptyContent={
        <>
          아직 찜한 대출이 없어요
          <Button $size="sm" $variant="outline" onClick={handleRecommend}>
            맞춤 추천 받기
          </Button>
        </>
      }
      hasMore={result.items.length < result.total}
      onMore={handleMore}
      isMoreLoading={isMoreLoading}
    />
  )
}

export default LikedList
