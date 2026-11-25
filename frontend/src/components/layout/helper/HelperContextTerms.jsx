import { useLocation } from 'react-router-dom'
import styled from 'styled-components'
import { DEFAULT_SCREEN_TERMS, SCREEN_TERMS } from '../../../constants/screenTerms'

// LY-11 이 화면 관련 용어: 지금 주소를 보고 constants/screenTerms.js에서 용어 3개를 골라 카드로 보여 줌
// 목록에 없는 주소면 기본 용어 3개. 설명은 받아 둔 용어 목록(terms)에서 이름이 같은 것을 찾아 붙인다.
// terms: [{ name, description }] 용어 목록
// TODO(API-10, CHORONG-62 장재영): 용어 목록이 올라오면 설명이 붙는다. (지금은 목록이 비어 있어 이름만 보임)
const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

const Term = styled.div`
  b {
    display: block;
    color: var(--ink);
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  p {
    margin-top: 4px;
    color: var(--ink-2);
    font-size: var(--fs-md);
    line-height: 1.6;
  }
`

// 주소에 맞는 용어 이름 3개: 위에서부터 맞춰 보고, 하위 주소는 위 주소 규칙을 따름 (/calc/reverse → /calc)
function getScreenTermNames(pathname) {
  const found = SCREEN_TERMS.find((screen) =>
    screen.isExact ? pathname === screen.path : pathname === screen.path || pathname.startsWith(`${screen.path}/`),
  )
  return found ? found.terms : DEFAULT_SCREEN_TERMS
}

function HelperContextTerms({ terms = [] }) {
  const { pathname } = useLocation()
  const names = getScreenTermNames(pathname)

  return (
    <List>
      {names.map((name) => {
        const term = terms.find((item) => item.name === name)
        return (
          <Term key={name}>
            <b>{name}</b>
            {term && <p>{term.description}</p>}
          </Term>
        )
      })}
    </List>
  )
}

export default HelperContextTerms
