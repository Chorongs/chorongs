import { Link } from 'react-router-dom'
import styled from 'styled-components'
import Highlight from '../../ui/Highlight'
import Icon from '../../ui/Icon'

// LY-10 도우미 용어 검색: 검색칸 / 결과 카드 최대 3개 / 추천어
// 입력할 때마다 받아 둔 용어 목록(terms)에서 걸러 보여 준다 (서버 재요청 없음). 입력은 50자까지
// 검색어 강조는 Highlight (E1). 검색어는 HelperPanel이 들고 있다 (검색어가 있으면 '이 화면 용어'를 숨기려고)
// terms: [{ name, description }] 용어 목록 / inputRef: 열리면 커서를 두려고 HelperPanel이 연결하는 입력칸
// TODO(API-10, CHORONG-62 장재영): HelperPanel이 용어 목록을 받아 넘기면 여기는 그대로 동작한다. (지금은 목록이 비어 있어 검색하면 '찾는 말이 없어요'가 나옴)
const MAX_LENGTH = 50
const MAX_RESULTS = 3
const SUGGESTED_WORDS = ['DSR', '거치기간', '중도상환']

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 14px;
  overflow: hidden;
  border: 1px solid var(--line-2);
  border-radius: var(--r-sm);
  background: var(--paper);
  color: var(--muted);
  transition: border-color var(--t-fast), box-shadow var(--t-fast);
  &:focus-within {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px var(--brand-soft);
  }
`

const Input = styled.input`
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--ink);
  font-size: var(--fs-base);
  font-weight: 500;
  &::placeholder {
    color: var(--muted);
  }
`

const Results = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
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

const Note = styled.p`
  margin-top: 8px;
  color: var(--cocoa);
  font-size: var(--fs-md);
  line-height: 1.6;
`

const WordButton = styled.button.attrs({ type: 'button' })`
  color: var(--brand-text);
  font-size: var(--fs-md);
  font-weight: 700;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

const PageLink = styled(Link)`
  color: var(--brand-text);
  font-weight: 700;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

// 이름에 검색어가 들어간 용어를 먼저, 그다음 설명에만 들어간 용어 (최대 3개)
function findTerms(terms, word) {
  const lower = word.toLowerCase()
  const isNameMatch = (term) => term.name.toLowerCase().includes(lower)
  return terms
    .filter((term) => isNameMatch(term) || term.description.toLowerCase().includes(lower))
    .sort((a, b) => Number(isNameMatch(b)) - Number(isNameMatch(a)))
    .slice(0, MAX_RESULTS)
}

function HelperSearch({ keyword, onKeywordChange, terms = [], inputRef }) {
  const word = keyword.trim()
  const results = word ? findTerms(terms, word) : []

  return (
    <div>
      <Field>
        <Icon name="search" size={17} />
        <Input
          ref={inputRef}
          type="search"
          value={keyword}
          maxLength={MAX_LENGTH}
          placeholder="예: DSR, 중도상환"
          aria-label="용어 검색"
          autoComplete="off"
          onChange={(event) => onKeywordChange(event.target.value.slice(0, MAX_LENGTH))}
        />
      </Field>
      {!word && (
        <Note>
          자주 찾는 말:{' '}
          {SUGGESTED_WORDS.map((suggested, index) => (
            <span key={suggested}>
              {index > 0 && ' · '}
              <WordButton onClick={() => onKeywordChange(suggested)}>{suggested}</WordButton>
            </span>
          ))}
        </Note>
      )}
      {word && results.length > 0 && (
        <Results>
          {results.map((term) => (
            <Term key={term.name}>
              <b>
                <Highlight text={term.name} keyword={word} />
              </b>
              <p>
                <Highlight text={term.description} keyword={word} />
              </p>
            </Term>
          ))}
        </Results>
      )}
      {word && results.length === 0 && (
        <Note>
          찾는 말이 없어요. <PageLink to="/help/terms">용어 사전</PageLink>에서 둘러보세요.
        </Note>
      )}
    </div>
  )
}

export default HelperSearch
