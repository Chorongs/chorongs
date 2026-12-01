import { useEffect, useState } from 'react'
import styled from 'styled-components'
import { getTerms, postTermRequest } from '../../api/helpApi'
import useUiStore from '../../store/useUiStore'
import { Button, EmptyBox, InlineError, Tag } from '../../styles/common'
import FeedbackButtons from '../common/FeedbackButtons'
import ChipGroup from '../ui/ChipGroup'
import Highlight from '../ui/Highlight'
import LoadingText from '../ui/LoadingText'
import SearchField from '../ui/SearchField'

// HP-04 대출 용어 사전 (SCR-12, /help/terms, 시안 #h-terms): 검색칸 / 분류 칩 / 용어 카드 (모두 펼친 같은 크기)
// 목록은 한 번 받아 두고 화면에서 거름 (API-10). 검색어, 분류가 바뀌면 바로 거름. 검색은 이름, 설명, 관련 단어에서
// 관련 단어 = 서버 keywords (적은 순서대로). 누르면 분류 '전체' + 검색창에 그 단어
// 검색 결과가 없으면 [이 단어 추가 요청하기] (API-43, 30자까지, 보내는 중과 보낸 뒤에는 잠금)
// 서버 글은 글자로만 출력, 설명의 줄바꿈은 그대로 (E1, white-space: pre-line)
// 카드 아래 칸에 관련 단어와 평가 버튼 FeedbackButtons (CM-19)
// TODO(CM-19, API-42, CHORONG-62 장재영): 목록 맨 아래 '용어 사전 전체' 평가는 서버가 helpId가 있는 글만 받아 아직 안 만듦
// API-53 못 찾은 용어 수집은 3차 (서버에 없음)
const ALL = '전체'
const CATEGORY_OPTIONS = [ALL, '금리', '상환', '심사/규제', '기관/상품', '생활 금융'].map((name) => ({
  value: name,
  label: name,
}))
const REQUEST_MAX = 30

const Head = styled.div`
  margin-bottom: 20px;
  h2 {
    font-size: var(--fs-h2);
    font-weight: 800;
  }
  p {
    margin-top: 6px;
    color: var(--cocoa);
  }
  @media (max-width: 899px) {
    h2 {
      font-size: var(--fs-h3);
    }
  }
`

const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
`

const SearchBox = styled.div`
  width: min(380px, 100%);
`

const Grid = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  grid-auto-rows: 1fr;
  gap: 12px;
  margin-top: 20px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: auto;
  }
`

const Card = styled.li`
  display: flex;
  flex-direction: column;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  & > p {
    margin: 6px 0 16px;
    color: var(--ink-2);
    font-size: var(--fs-md);
    line-height: 1.65;
    white-space: pre-line;
  }
`

const CardTitle = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  b {
    font-size: var(--fs-lg);
    font-weight: 800;
  }
`

const Related = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--mist);
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.5;
`

const WordButton = styled.button.attrs({ type: 'button' })`
  color: var(--brand-text);
  font-size: var(--fs-sm);
  font-weight: 700;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

const Miss = styled(EmptyBox)`
  gap: 8px;
  margin-top: 20px;
  b {
    color: var(--ink);
    font-size: var(--fs-xl);
    font-weight: 800;
  }
  small {
    color: var(--cocoa);
    font-size: var(--fs-xs);
    font-weight: 600;
  }
`

const SearchedWord = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  margin: 6px 0;
  padding: 6px 12px;
  border-radius: var(--r-sm);
  background: var(--mist);
  color: var(--ink);
  font-weight: 800;
  overflow-wrap: anywhere;
`

const StateBox = styled.div`
  margin-top: 20px;
`

// 이름, 설명, 관련 단어에서 찾음. 이름이 맞는 것 → 설명이 맞는 것 → 관련 단어만 맞는 것 순 (DSR을 치면 DSR 카드가 먼저)
function searchTerms(terms, lower) {
  const includes = (text) => String(text ?? '').toLowerCase().includes(lower)
  const getRank = (term) => {
    if (includes(term.title)) return 0
    if (includes(term.content)) return 1
    return (term.keywords ?? []).some(includes) ? 2 : -1
  }
  return terms
    .map((term) => ({ term, rank: getRank(term) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((item) => item.term)
}

function TermDictionary() {
  const showToast = useUiStore((state) => state.showToast)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading', terms: [] })
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState(ALL)
  const [isSending, setIsSending] = useState(false)
  // 이 화면에서 이미 추가 요청한 단어
  const [requested, setRequested] = useState([])

  useEffect(() => {
    let isCancelled = false
    getTerms()
      .then((terms) => {
        if (!isCancelled) setResult({ status: 'done', terms: terms ?? [] })
      })
      .catch(() => {
        if (!isCancelled) setResult({ status: 'error', terms: [] })
      })
    return () => {
      isCancelled = true
    }
  }, [attempt])

  const handleRetry = () => {
    setResult({ status: 'loading', terms: [] })
    setAttempt((count) => count + 1)
  }

  const handleRelated = (related) => {
    setCategory(ALL)
    setKeyword(related)
  }

  const word = keyword.trim()
  const lower = word.toLowerCase()
  const inCategory = result.terms.filter((term) => category === ALL || term.category === category)
  const shown = word ? searchTerms(inCategory, lower) : inCategory
  const isTooLong = word.length > REQUEST_MAX
  const isRequested = requested.includes(word)

  const handleRequest = async () => {
    if (isSending || isRequested || isTooLong || !word) return
    setIsSending(true)
    try {
      await postTermRequest(word)
      setRequested((prev) => [...prev, word])
      showToast(`‘${word}’ 추가 요청을 받았어요. 많이 찾는 단어부터 넣을게요`)
    } catch (error) {
      showToast(error.response?.status === 429 ? '잠시 후 다시 시도해 주세요' : '요청을 보내지 못했어요. 다시 시도해 주세요')
    } finally {
      setIsSending(false)
    }
  }

  const renderList = () => {
    if (result.status === 'loading') return <LoadingText />
    if (result.status === 'error') {
      return (
        <StateBox>
          <EmptyBox>
            용어를 불러오지 못했어요
            <Button $variant="outline" $size="sm" onClick={handleRetry}>
              다시 시도
            </Button>
          </EmptyBox>
        </StateBox>
      )
    }
    if (shown.length === 0 && word) {
      return (
        <Miss>
          <b>찾으시는 단어가 아직 없어요</b>
          <p>어떤 단어인지 알려주시면 사전에 추가할게요.</p>
          <SearchedWord>
            <small>검색한 단어</small>
            {word}
          </SearchedWord>
          <Button $variant="outline" $size="sm" disabled={isSending || isRequested || isTooLong} onClick={handleRequest}>
            {isRequested ? '요청했어요' : '+ 이 단어 추가 요청하기'}
          </Button>
          <InlineError>{isTooLong ? `추가 요청은 ${REQUEST_MAX}자까지 할 수 있어요` : ''}</InlineError>
          <small>개인정보는 적지 않아도 돼요.</small>
        </Miss>
      )
    }
    if (shown.length === 0) {
      return (
        <StateBox>
          <EmptyBox>아직 등록된 용어가 없어요</EmptyBox>
        </StateBox>
      )
    }
    return (
      <Grid>
        {shown.map((term) => {
          const related = (term.keywords ?? []).map((item) => item.trim()).filter(Boolean)
          return (
            <Card key={term.helpId}>
              <CardTitle>
                <b>
                  <Highlight text={term.title} keyword={word} />
                </b>
                <Tag>{term.category}</Tag>
              </CardTitle>
              <p>
                <Highlight text={term.content} keyword={word} />
              </p>
              <Related>
                {related.length > 0 && (
                  <div>
                    관련 단어:{' '}
                    {related.map((name, index) => (
                      <span key={name}>
                        {index > 0 && ', '}
                        <WordButton onClick={() => handleRelated(name)}>
                          <Highlight text={name} keyword={word} />
                        </WordButton>
                      </span>
                    ))}
                  </div>
                )}
                <FeedbackButtons type="TERM" targetKey={term.helpId} />
              </Related>
            </Card>
          )
        })}
      </Grid>
    )
  }

  return (
    <div>
      <Head>
        <h2>대출 용어 사전</h2>
        <p>상품 설명에 자주 나오는 말을 쉬운 말로 풀었어요.</p>
      </Head>
      <Tools>
        <SearchBox>
          <SearchField value={keyword} onChange={setKeyword} placeholder="용어 검색 (예: DSR, 거치기간)" label="용어 검색" />
        </SearchBox>
        <ChipGroup label="분류" size="sm" options={CATEGORY_OPTIONS} value={category} onChange={setCategory} />
      </Tools>
      {renderList()}
    </div>
  )
}

export default TermDictionary
