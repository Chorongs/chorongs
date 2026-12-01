import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import styled from 'styled-components'
import { getTips } from '../../api/helpApi'
import { Button, Chip, EmptyBox, Tag } from '../../styles/common'
import { getSubjectParticle } from '../../utils/removeText'
import ChipGroup from '../ui/ChipGroup'
import Highlight from '../ui/Highlight'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import SearchField from '../ui/SearchField'

// HP-08 금융 TIP (SCR-15, /help/tips?open=, 시안 #h-tips): 검색칸 / 분류 칩(+개수) / 'N개' / 제목 + 요약 + 태그 + 펼침 화살표 → 누르면 자세히
// 목록은 한 번 받아 두고 화면에서 거름 (API-12). 칩은 용어 사전과 같은 분류(category) 필터 (검색창에 넣지 않음), 태그 = 서버 keywords
// 검색은 제목, 요약, 자세히, 태그에서. 검색어가 자세히에만 있으면 펼쳐서 보여 줌
// ?open={번호}: 엑셀 번호(helpNo, DB마다 같음)의 TIP을 펼치고 화면 가운데로. 없는 번호면 아무것도 안 함
// 0건이면 다른 분류 칩 4개
// 서버 글은 글자로만 출력, 자세히의 줄바꿈은 그대로 (E1, white-space: pre-line)
const ALL = '전체'
const CATEGORIES = ['금리', '상환', '심사/규제', '기관/상품', '생활 금융']
const SUGGEST_COUNT = 4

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

const CountText = styled.p`
  margin: 20px 0 8px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  b {
    color: var(--ink);
    font-family: var(--f-num);
  }
`

const List = styled.ul`
  border-top: 1px solid var(--line);
  li {
    border-bottom: 1px solid var(--line);
  }
`

const TipButton = styled.button.attrs({ type: 'button' })`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px 16px;
  width: 100%;
  margin: 4px 0;
  padding: 18px 16px;
  border-radius: var(--r-sm);
  background: ${({ $isOpen }) => ($isOpen ? 'var(--brand-soft)' : 'transparent')};
  text-align: left;
  &:hover {
    background: var(--brand-soft);
  }
`

const TipText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  b {
    color: var(--ink);
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  span {
    color: var(--cocoa);
    font-size: var(--fs-md);
  }
  @media (max-width: 899px) {
    grid-area: 1 / 1;
  }
`

// 오른쪽: 태그 + 펼침 화살표. 좁은 화면에서는 묶음을 풀어(display: contents) 화살표는 제목 오른쪽, 태그는 글 아래에
const TipSide = styled.span`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  @media (max-width: 899px) {
    display: contents;
  }
`

// 자주 묻는 질문과 같은 모양의 펼침 화살표
const Arrow = styled.span`
  display: flex;
  flex: none;
  color: var(--muted);
  transition: transform var(--t-pop);
  transform: rotate(${({ $isOpen }) => ($isOpen ? '180deg' : '0deg')});
  @media (max-width: 899px) {
    grid-area: 1 / 2;
    align-self: start;
  }
`

const TipTags = styled.span`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  @media (max-width: 899px) {
    grid-area: 2 / 1;
    justify-content: flex-start;
  }
`

const Detail = styled.div`
  max-width: 68ch;
  padding: 4px 16px 20px;
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.7;
  white-space: pre-line;
`

const Suggest = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`

const StateBox = styled.div`
  margin-top: 20px;
`

function FinanceTipList() {
  const [searchParams] = useSearchParams()
  const openNo = Number(searchParams.get('open'))
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading', tips: [] })
  const [keyword, setKeyword] = useState('')
  const [category, setCategory] = useState(ALL)
  // 사용자가 직접 펼치거나 접은 것만 담음 (없으면 기본 상태를 따름)
  const [openMap, setOpenMap] = useState({})
  const itemRefs = useRef({})

  useEffect(() => {
    let isCancelled = false
    getTips()
      .then((tips) => {
        if (!isCancelled) setResult({ status: 'done', tips: tips ?? [] })
      })
      .catch(() => {
        if (!isCancelled) setResult({ status: 'error', tips: [] })
      })
    return () => {
      isCancelled = true
    }
  }, [attempt])

  useEffect(() => {
    if (result.status !== 'done' || !openNo) return
    itemRefs.current[openNo]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [result.status, openNo])

  const handleRetry = () => {
    setResult({ status: 'loading', tips: [] })
    setAttempt((count) => count + 1)
  }

  // 검색어가 바뀌면 펼침 상태를 처음으로
  const handleKeywordChange = (value) => {
    setKeyword(value)
    setOpenMap({})
  }

  const handleSuggest = (name) => {
    setCategory(name)
    handleKeywordChange('')
  }

  const word = keyword.trim()
  const lower = word.toLowerCase()
  const includesWord = (text) => String(text ?? '').toLowerCase().includes(lower)
  const shown = result.tips.filter(
    (tip) =>
      (category === ALL || tip.category === category) &&
      (!word || includesWord(`${tip.title} ${tip.summary} ${tip.content} ${(tip.keywords ?? []).join(' ')}`)),
  )
  const chipOptions = [ALL, ...CATEGORIES].map((name) => {
    const count = name === ALL ? result.tips.length : result.tips.filter((tip) => tip.category === name).length
    return { value: name, label: `${name} ${count}` }
  })

  const renderList = () => {
    if (result.status === 'loading') return <LoadingText />
    if (result.status === 'error') {
      return (
        <StateBox>
          <EmptyBox>
            팁을 불러오지 못했어요
            <Button $variant="outline" $size="sm" onClick={handleRetry}>
              다시 시도
            </Button>
          </EmptyBox>
        </StateBox>
      )
    }
    return (
      <>
        <CountText aria-live="polite">
          {word ? `${category === ALL ? '' : `${category} 중 `}‘${word}’${getSubjectParticle(word)} 들어간 팁 ` : `${category} `}
          <b>{shown.length}</b>개
        </CountText>
        {shown.length === 0 ? (
          <EmptyBox>
            <Icon name="search" />
            {word ? `‘${word}’${getSubjectParticle(word)} 들어간 팁이 없어요.` : '이 분류의 팁이 아직 없어요.'} 이런 분류는 어때요?
            <Suggest>
              {CATEGORIES.filter((name) => name !== category)
                .slice(0, SUGGEST_COUNT)
                .map((name) => (
                  <Chip key={name} $size="sm" onClick={() => handleSuggest(name)}>
                    {name}
                  </Chip>
                ))}
            </Suggest>
          </EmptyBox>
        ) : (
          <List>
            {shown.map((tip) => {
              // 검색어가 자세히에만 있거나 ?open= 으로 온 TIP은 펼쳐서 시작
              const isOnlyInDetail = Boolean(word) && !includesWord(`${tip.title} ${tip.summary}`) && includesWord(tip.content)
              const isOpen = openMap[tip.helpId] ?? (isOnlyInDetail || tip.helpNo === openNo)
              const bodyId = `tip-${tip.helpId}`
              return (
                <li
                  key={tip.helpId}
                  ref={(element) => {
                    itemRefs.current[tip.helpNo] = element
                  }}
                >
                  <TipButton
                    $isOpen={isOpen}
                    aria-expanded={isOpen}
                    aria-controls={bodyId}
                    onClick={() => setOpenMap((prev) => ({ ...prev, [tip.helpId]: !isOpen }))}
                  >
                    <TipText>
                      <b>
                        <Highlight text={tip.title} keyword={word} />
                      </b>
                      <span>
                        <Highlight text={tip.summary} keyword={word} />
                      </span>
                    </TipText>
                    <TipSide>
                      <TipTags>
                        {(tip.keywords ?? []).map((name) => (
                          <Tag key={name}>
                            <Highlight text={name} keyword={word} />
                          </Tag>
                        ))}
                      </TipTags>
                      <Arrow $isOpen={isOpen}>
                        <Icon name="chevron_down" />
                      </Arrow>
                    </TipSide>
                  </TipButton>
                  <Detail id={bodyId} hidden={!isOpen}>
                    <Highlight text={tip.content} keyword={word} />
                  </Detail>
                </li>
              )
            })}
          </List>
        )}
      </>
    )
  }

  return (
    <div>
      <Head>
        <h2>금융 TIP</h2>
        <p>대출을 알아볼 때 알아두면 손해 보지 않는 내용이에요. 궁금한 단어를 검색하거나 분류를 눌러 보세요.</p>
      </Head>
      <Tools>
        <SearchBox>
          <SearchField value={keyword} onChange={handleKeywordChange} placeholder="팁 검색 (예: 수수료, 연체)" label="팁 검색" />
        </SearchBox>
        <ChipGroup label="분류" size="sm" options={chipOptions} value={category} onChange={setCategory} />
      </Tools>
      {renderList()}
    </div>
  )
}

export default FinanceTipList
