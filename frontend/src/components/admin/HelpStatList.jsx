import { useEffect, useState } from 'react'
import * as adminApi from '../../api/adminApi'
import { HELP_STAT_TYPE_OPTIONS } from '../../constants/options'
import { BusyList, EmptyBox, Tag } from '../../styles/common'
import { formatNumber } from '../../utils/format'
import { toLoading } from '../../utils/loadingState'
import SectionHeader from '../common/SectionHeader'
import ChipGroup from '../ui/ChipGroup'
import LoadingText from '../ui/LoadingText'
import Pager from '../ui/Pager'
import { AdminItem, AdminList, AdminSection, RetryStatus } from './AdminList'

// AD-16 도움말 평가 현황: 도움말 글마다 '도움돼요', '별로예요' 횟수 (CM-19, HELP-06) / 보기만
// 종류 칩 (자주 묻는 질문 기본, 대출 용어, 금융 TIP) / 별로예요 많은 순 → 도움돼요 적은 순 → 글 번호 순 20건씩 (정렬은 서버, API-69, Pager E7)
// 줄 (MY 줄 모양): 맨 위 '별로예요가 더 많음' 딱지 줄 (별로예요 > 도움돼요) / 위 글 제목 / 아래 도움돼요 n, 별로예요 m (자주 묻는 질문은 연 횟수도)
// 칩이나 쪽을 바꾸면 새 목록이 올 때까지 이전 목록을 흐리게 두고 누를 수 없게 (inert, 바꾸는 함수에서 바꿈). 처음 열 때만 '불러오는 중' 글
// 글을 고치는 일은 이 화면 밖 (도움말 적재)
const PAGE_SIZE = 20

function countText(item) {
  const counts = [`도움돼요 ${formatNumber(item.helpfulCount)}`, `별로예요 ${formatNumber(item.unhelpfulCount)}`]
  if (item.helpType === 'FAQ') counts.push(`연 횟수 ${formatNumber(item.openCount)}`)
  return counts.join(', ')
}

function HelpStatList() {
  const [type, setType] = useState(HELP_STAT_TYPE_OPTIONS[0].value)
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  // 목록: status loading / error / done, total = 이 종류의 글 수
  const [result, setResult] = useState({ status: 'loading', items: [], total: 0 })

  useEffect(() => {
    let isCancelled = false
    adminApi
      .getHelpStats({ type, page })
      .then((data) => {
        if (!isCancelled) setResult({ status: 'done', items: data?.list ?? [], total: data?.total ?? 0 })
      })
      .catch((err) => {
        // 401은 공통 처리(E4)가 로그인 화면으로 보냄
        if (!isCancelled && err.response?.status !== 401) setResult({ status: 'error', items: [], total: 0 })
      })
    return () => {
      isCancelled = true
    }
  }, [type, page, attempt])

  const reload = () => {
    setResult(toLoading)
    setAttempt((count) => count + 1)
  }

  // 같은 칩, 같은 쪽을 다시 누르면 다시 받지 않으므로 그대로 둠 (로딩으로 바꾸면 멈춤)
  const handleType = (value) => {
    if (value === type) return
    setResult(toLoading)
    setType(value)
    setPage(1)
  }

  const handlePage = (value) => {
    if (value === page) return
    setResult(toLoading)
    setPage(value)
  }

  const isBusy = result.status === 'loading' && Boolean(result.hasShown)

  let body
  if (result.status === 'loading' && !isBusy) {
    body = <LoadingText />
  } else if (result.status === 'error') {
    body = <RetryStatus text="도움말 평가를 불러오지 못했어요" onRetry={reload} />
  } else if (result.items.length === 0) {
    body = <EmptyBox>이 종류의 도움말 글이 없어요</EmptyBox>
  } else {
    body = (
      <AdminList label="도움말 평가">
        {result.items.map((item) => (
          <AdminItem
            key={item.helpId}
            main={item.title}
            tags={item.unhelpfulCount > item.helpfulCount && <Tag $variant="bad">별로예요가 더 많음</Tag>}
            sub={countText(item)}
          />
        ))}
      </AdminList>
    )
  }

  return (
    <AdminSection>
      <SectionHeader
        title="도움말 평가"
        description="이용자가 도움말 글에 누른 '도움돼요', '별로예요' 횟수예요. 별로예요가 많은 글부터 보여요. 고칠 글을 고를 때 참고해 주세요."
        size="md"
      />
      <ChipGroup options={HELP_STAT_TYPE_OPTIONS} value={type} onChange={handleType} size="sm" label="도움말 종류" />
      <BusyList $isBusy={isBusy} inert={isBusy} aria-busy={isBusy}>
        {body}
      </BusyList>
      <Pager
        page={page}
        pageCount={Math.ceil(result.total / PAGE_SIZE)}
        onChange={handlePage}
        label="도움말 평가 쪽"
        disabled={result.status !== 'done' && !isBusy}
      />
    </AdminSection>
  )
}

export default HelpStatList
