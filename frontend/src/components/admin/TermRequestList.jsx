import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { Tag } from '../../styles/common'
import { formatDateTime } from '../../utils/format'
import { AdminDeleteList } from './AdminList'

// AD-14 용어 추가 요청: 이용자가 용어 사전에 없는 단어를 요청한 기록 (HELP-07) / 요청 많은 순 20건씩 (API-66 GET, PageInfo, Pager E7)
// 줄 (MY 줄 모양): 맨 위 '사전에 있음' 딱지 줄 (그사이 사전에 넣은 단어, inDictionary) / 위 단어 / 아래 처음 요청, 마지막 요청 / 오른쪽 요청 횟수
// 쪽 넘김, 고르기 ([선택 삭제] [취소] [모두 선택] [N개 삭제]), 줄 X, 확인 창, 알림은 이용자 의견(AD-15)과 같은 AdminDeleteList (API-66 DELETE)
// 사전에 단어를 넣는 일은 이 화면 밖 (도움말 적재)

const Count = styled.span`
  flex: none;
  color: var(--ink);
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`

const getId = (item) => item.requestId

const getItemLabel = (item) => item.termWord

const getRow = (item) => ({
  main: item.termWord,
  tags: item.inDictionary && <Tag $variant="good">사전에 있음</Tag>,
  sub: `처음 요청 ${formatDateTime(item.createdAt)}, 마지막 요청 ${formatDateTime(item.lastRequestedAt)}`,
  action: <Count>{item.requestCount}회</Count>,
})

function TermRequestList() {
  return (
    <AdminDeleteList
      title="용어 추가 요청"
      description="이용자가 용어 사전에서 찾지 못해 추가를 요청한 단어예요. 많이 요청한 순으로 보여요. 사전에 넣었거나 넣지 않을 단어는 골라 삭제해 주세요."
      emptyText="용어 추가 요청이 없어요"
      itemName="단어"
      note="목록에서만 삭제해요. 같은 단어를 이용자가 다시 요청하면 1회부터 새로 쌓여요."
      fetchPage={adminApi.getTermRequests}
      deleteItems={adminApi.deleteTermRequests}
      getId={getId}
      getItemLabel={getItemLabel}
      getRow={getRow}
    />
  )
}

export default TermRequestList
