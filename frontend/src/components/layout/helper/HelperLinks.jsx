import { Link } from 'react-router-dom'
import styled from 'styled-components'
import { getDocProgress } from '../../../constants/docs'
import useDocStore from '../../../store/useDocStore'
import { Tag } from '../../../styles/common'
import Icon from '../../ui/Icon'

// LY-12 도우미 바로가기: 자주 묻는 질문 / 필요 서류 체크리스트 (준비율 %) / 대출 용어 사전 / 불법 금융 대응 / 금융감독원 1332 안내
// 준비율은 useDocStore의 체크 (서류 체크리스트에서 체크하면 바로 바뀜). 동작은 링크 이동뿐
const LINKS = [
  { label: '자주 묻는 질문', to: '/help/faq' },
  { label: '필요 서류 체크리스트', to: '/help/docs', hasRate: true },
  { label: '대출 용어 사전', to: '/help/terms' },
  { label: '불법 금융 대응', to: '/help/illegal' },
]

const List = styled.nav`
  display: flex;
  flex-direction: column;
`

const Item = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  color: var(--ink-2);
  font-size: var(--fs-md);
  font-weight: 700;
  &:hover {
    color: var(--ink);
  }
  & > span:last-child {
    display: flex;
    color: var(--muted);
  }
`

const Rate = styled(Tag).attrs({ $variant: 'acc' })`
  margin-left: auto;
  margin-right: 8px;
  font-family: var(--f-num);
`

const Alert = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
  padding: 12px 14px;
  border-radius: var(--r-sm);
  background: var(--bad-soft);
  & > span:first-child {
    display: flex;
    flex: none;
    color: var(--bad);
  }
  & > span:last-child {
    display: flex;
    flex-direction: column;
    line-height: 1.35;
  }
  small {
    color: var(--bad);
    font-size: var(--fs-xs);
    font-weight: 800;
  }
  b {
    color: var(--ink);
    font-size: var(--fs-md);
    font-weight: 800;
  }
  b span {
    font-family: var(--f-num);
    font-size: var(--fs-lg);
    font-weight: 900;
  }
`

function HelperLinks() {
  const docType = useDocStore((state) => state.docType)
  const checks = useDocStore((state) => state.checks)
  const { percent } = getDocProgress(docType, checks[docType])

  return (
    <>
      <List aria-label="도움말 바로가기">
        {LINKS.map((link) => (
          <Item key={link.to} to={link.to}>
            {link.label}
            {link.hasRate && <Rate>{percent}%</Rate>}
            <span>
              <Icon name="chevron_right" size={16} />
            </span>
          </Item>
        ))}
      </List>
      <Alert>
        <span>
          <Icon name="shield" />
        </span>
        <span>
          <small>불법 금융이 의심되면</small>
          <b>
            금융감독원 <span>1332</span>
          </b>
        </span>
      </Alert>
    </>
  )
}

export default HelperLinks
