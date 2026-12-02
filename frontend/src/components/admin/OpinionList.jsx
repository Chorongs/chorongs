import styled from 'styled-components'
import * as adminApi from '../../api/adminApi'
import { formatDateTime } from '../../utils/format'
import { AdminDeleteList } from './AdminList'

// AD-15 이용자 의견: 도움말 '의견 남기기'(HP-03, HELP-05)로 받은 글 / 최신순 20건씩 (API-68 GET, PageInfo, Pager E7)
// 줄 (MY 줄 모양): 위 보낸 시각, 회원 여부 / 아래 의견 글 전체 (300자까지라 줄을 넘겨 다 보임. 글자로만 그림 E1)
// 쪽 넘김, 고르기 ([선택 삭제] [취소] [모두 선택] [N개 삭제]), 줄 X, 확인 창, 알림은 용어 추가 요청(AD-14)과 같은 AdminDeleteList (API-68 DELETE)
// 답을 다는 기능은 없음 (보낸 사람을 알 수 없음)

// 의견 글: 긴 단어(주소 등)도 칸 안에서 줄을 넘김, 줄바꿈은 그대로
const OpinionText = styled.span`
  display: block;
  margin-top: 2px;
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
`

const getId = (item) => item.questionId

const getItemLabel = (item) => `${formatDateTime(item.createdAt)} 의견`

const getRow = (item) => ({
  main: `${formatDateTime(item.createdAt)}, ${item.member ? '회원' : '비회원'}`,
  sub: <OpinionText>{item.content}</OpinionText>,
})

function OpinionList() {
  return (
    <AdminDeleteList
      title="이용자 의견"
      description="이용자가 도움말 '의견 남기기'로 보낸 글이에요. 최신순으로 보여요. 읽고 반영했거나 개인정보가 적힌 의견은 골라 삭제해 주세요."
      emptyText="받은 의견이 없어요"
      itemName="의견"
      note="삭제한 의견은 되돌릴 수 없어요."
      fetchPage={adminApi.getQuestions}
      deleteItems={adminApi.deleteQuestions}
      getId={getId}
      getItemLabel={getItemLabel}
      getRow={getRow}
    />
  )
}

export default OpinionList
