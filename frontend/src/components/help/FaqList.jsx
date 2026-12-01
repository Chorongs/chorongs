import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components'
import { getFaqs, postFaqOpen } from '../../api/helpApi'
import { Button, EmptyBox } from '../../styles/common'
import { getSubjectParticle } from '../../utils/removeText'
import FeedbackButtons from '../common/FeedbackButtons'
import Highlight from '../ui/Highlight'
import Icon from '../ui/Icon'
import LoadingText from '../ui/LoadingText'
import SearchField from '../ui/SearchField'
import FaqAskBox from './FaqAskBox'

// HP-02 자주 묻는 질문 (SCR-11, /help/faq, 시안 #h-faq): 검색칸 / 많이 묻는 질문 TOP 3 / 분류 → 질문 → 답
// 목록은 한 번 받아 두고 화면에서 거름 (API-11). 질문을 펼치면 연 횟수 +1 (실패해도 화면에는 안 보임)
// 검색하면 분류 없이 결과만, 검색어 강조. 첫 결과(결과가 3개 이하면 모두)는 펼쳐 보여 줌 (시안, 이때는 횟수를 올리지 않음)
// 답은 서버 글을 글자로만 출력하고 줄바꿈은 그대로 (E1, white-space: pre-line)
// 펼치기에 '열 때 횟수 올리기'가 필요해서 UI-14 Accordion 대신 이 파일에서 만듦
// 답 옆에 평가 버튼 FeedbackButtons (CM-19, 자리와 모양은 시안, 좁으면 답 아래 오른쪽 끝)
// 목록 아래에 의견 남기기 칸 FaqAskBox (HP-03). 검색 결과가 없으면 아래에 의견을 남기라고 안내
const CATEGORY_ORDER = ['사이트 이용', '대출 상식', '신용/금리']
const TOP_COUNT = 3

// 답 아래 [계산기로 가기]: 엑셀 번호(helpNo)로 고름 (helpId는 DB마다 다름)
const CALC_LINKS = { 11: '/calc', 13: '/calc/reverse' }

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

const SearchBox = styled.div`
  max-width: 520px;
  margin-bottom: 16px;
`

const Top = styled.div`
  margin-bottom: 20px;
  h3 {
    margin-bottom: 8px;
    font-size: var(--fs-base);
    font-weight: 800;
  }
  h3 em {
    color: var(--brand-text);
    font-family: var(--f-num);
    font-style: normal;
    font-weight: 900;
  }
`

const TopList = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const TopButton = styled.button.attrs({ type: 'button' })`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  color: var(--ink);
  text-align: left;
  &:hover {
    border-color: var(--brand);
  }
  em {
    flex: none;
    width: 22px;
    color: var(--brand-text);
    font-family: var(--f-num);
    font-size: var(--fs-h4);
    font-style: normal;
    font-weight: 900;
  }
  b {
    flex: 1;
    font-size: var(--fs-md);
    font-weight: 700;
    line-height: 1.45;
  }
  & > span {
    display: flex;
    flex: none;
    color: var(--muted);
  }
`

const Groups = styled.div`
  overflow: hidden;
  border: 1px solid var(--line-2);
  border-radius: var(--r-lg);
  background: var(--paper);
  & > div + div {
    border-top: 1px solid var(--line);
  }
`

const Arrow = styled.span`
  display: flex;
  flex: none;
  color: var(--muted);
  transition: transform var(--t-pop);
  transform: rotate(${({ $isOpen }) => ($isOpen ? '180deg' : '0deg')});
`

const GroupButton = styled.button.attrs({ type: 'button' })`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 20px 24px;
  background: ${({ $isOpen }) => ($isOpen ? 'var(--mist)' : 'transparent')};
  color: var(--ink);
  font-size: var(--fs-lg);
  font-weight: 800;
  text-align: left;
  small {
    margin-left: 8px;
    color: var(--muted);
    font-family: var(--f-num);
    font-size: var(--fs-md);
    font-weight: 800;
  }
  @media (max-width: 899px) {
    padding: 18px 16px;
  }
`

const GroupBody = styled.div`
  padding: 0 24px;
  & > div:last-child {
    border-bottom: 0;
  }
  @media (max-width: 899px) {
    padding: 0 12px;
  }
`

const Results = styled.div`
  border-top: 1px solid var(--line);
`

const Item = styled.div`
  border-bottom: 1px solid var(--line);
`

const Question = styled.button.attrs({ type: 'button' })`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  padding: 18px 4px;
  color: var(--ink);
  font-size: var(--fs-base);
  font-weight: 800;
  text-align: left;
  em {
    margin-right: 8px;
    color: var(--brand-text);
    font-family: var(--f-num);
    font-style: normal;
    font-weight: 900;
  }
`

const Category = styled.small`
  display: inline-block;
  margin-left: 8px;
  padding: 2px 8px;
  border-radius: var(--r-xs);
  background: var(--mist);
  color: var(--cocoa);
  font-size: var(--fs-xs);
  font-weight: 700;
  vertical-align: 2px;
`

const Answer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 28px;
  padding: 0 4px 22px 30px;
  color: var(--ink-2);
  line-height: 1.75;
  &[hidden] {
    display: none;
  }
  p {
    white-space: pre-line;
  }
  a {
    margin-top: 12px;
  }
  @media (max-width: 899px) {
    padding-left: 4px;
  }
`

const AnswerText = styled.div`
  flex: 1 1 360px;
  max-width: 68ch;
`

const AnswerFeedback = styled(FeedbackButtons)`
  margin-left: auto;
  padding: 8px 8px 8px 14px;
  border-radius: var(--r-sm);
  background: var(--mist);
`

// 분류 순서는 명세서 순서, 목록에 없는 분류는 뒤에 붙임
function groupByCategory(faqs) {
  const names = [...new Set([...CATEGORY_ORDER, ...faqs.map((faq) => faq.category)])]
  return names
    .map((name) => ({ name, items: faqs.filter((faq) => faq.category === name) }))
    .filter((group) => group.items.length > 0)
}

// 많이 연 순서 3개 (같으면 엑셀 번호 순)
function getTopFaqs(faqs) {
  return [...faqs]
    .sort((a, b) => (b.openCount ?? 0) - (a.openCount ?? 0) || a.helpNo - b.helpNo)
    .slice(0, TOP_COUNT)
}

function FaqList() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ status: 'loading', faqs: [] })
  const [keyword, setKeyword] = useState('')
  const [openGroups, setOpenGroups] = useState({})
  const [openItems, setOpenItems] = useState({})
  // TOP 3를 눌렀을 때 화면 가운데로 옮길 질문
  const [scrollTarget, setScrollTarget] = useState(null)
  const itemRefs = useRef({})

  useEffect(() => {
    let isCancelled = false
    getFaqs()
      .then((faqs) => {
        if (!isCancelled) setResult({ status: 'done', faqs: faqs ?? [] })
      })
      .catch(() => {
        if (!isCancelled) setResult({ status: 'error', faqs: [] })
      })
    return () => {
      isCancelled = true
    }
  }, [attempt])

  useEffect(() => {
    if (!scrollTarget) return
    itemRefs.current[scrollTarget.helpId]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [scrollTarget])

  const handleRetry = () => {
    setResult({ status: 'loading', faqs: [] })
    setAttempt((count) => count + 1)
  }

  // 검색어가 바뀌면 펼침 상태를 처음으로
  const handleKeywordChange = (value) => {
    setKeyword(value)
    setOpenItems({})
  }

  const openQuestion = (helpId) => {
    setOpenItems((prev) => ({ ...prev, [helpId]: true }))
    postFaqOpen(helpId).catch(() => {})
  }

  const toggleQuestion = (helpId, isOpen) => {
    if (isOpen) setOpenItems((prev) => ({ ...prev, [helpId]: false }))
    else openQuestion(helpId)
  }

  const handleTopClick = (faq) => {
    setOpenGroups((prev) => ({ ...prev, [faq.category]: true }))
    if (!openItems[faq.helpId]) openQuestion(faq.helpId)
    setScrollTarget({ helpId: faq.helpId })
  }

  const word = keyword.trim()
  const lower = word.toLowerCase()
  const found = word
    ? result.faqs.filter((faq) => `${faq.title} ${faq.content}`.toLowerCase().includes(lower))
    : []

  const renderQuestion = (faq, defaultOpen) => {
    const isOpen = openItems[faq.helpId] ?? defaultOpen
    const bodyId = `faq-${faq.helpId}`
    return (
      <Item
        key={faq.helpId}
        ref={(element) => {
          itemRefs.current[faq.helpId] = element
        }}
      >
        <Question aria-expanded={isOpen} aria-controls={bodyId} onClick={() => toggleQuestion(faq.helpId, isOpen)}>
          <span>
            <em>Q</em>
            <Highlight text={faq.title} keyword={word} />
            {word && <Category>{faq.category}</Category>}
          </span>
          <Arrow $isOpen={isOpen}>
            <Icon name="chevron_down" />
          </Arrow>
        </Question>
        <Answer id={bodyId} hidden={!isOpen}>
          <AnswerText>
            <p>
              <Highlight text={faq.content} keyword={word} />
            </p>
            {CALC_LINKS[faq.helpNo] && (
              <Button as={Link} to={CALC_LINKS[faq.helpNo]} $variant="outline" $size="sm">
                계산기로 가기
                <Icon name="arrow" size={13} />
              </Button>
            )}
          </AnswerText>
          <AnswerFeedback type="FAQ" targetKey={faq.helpId} downText="더 좋은 답변으로 고칠게요" />
        </Answer>
      </Item>
    )
  }

  const renderList = () => {
    if (result.status === 'loading') return <LoadingText />
    if (result.status === 'error') {
      return (
        <EmptyBox>
          질문을 불러오지 못했어요
          <Button $variant="outline" $size="sm" onClick={handleRetry}>
            다시 시도
          </Button>
        </EmptyBox>
      )
    }
    if (result.faqs.length === 0) return <EmptyBox>아직 등록된 질문이 없어요</EmptyBox>
    if (word) {
      if (found.length === 0) {
        return (
          <EmptyBox>
            <Icon name="search" />‘{word}’{getSubjectParticle(word)} 들어간 질문이 없어요. 아래에 의견을 남겨 주세요.
          </EmptyBox>
        )
      }
      return <Results>{found.map((faq, index) => renderQuestion(faq, index === 0 || found.length <= 3))}</Results>
    }
    return (
      <>
        <Top>
          <h3>
            많이 묻는 질문 <em>TOP 3</em>
          </h3>
          <TopList>
            {getTopFaqs(result.faqs).map((faq, index) => (
              <TopButton key={faq.helpId} onClick={() => handleTopClick(faq)}>
                <em>{index + 1}</em>
                <b>{faq.title}</b>
                <span>
                  <Icon name="chevron_right" size={16} />
                </span>
              </TopButton>
            ))}
          </TopList>
        </Top>
        <Groups>
          {groupByCategory(result.faqs).map((group) => {
            const isOpen = Boolean(openGroups[group.name])
            return (
              <div key={group.name}>
                <GroupButton
                  $isOpen={isOpen}
                  aria-expanded={isOpen}
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [group.name]: !isOpen }))}
                >
                  <span>
                    {group.name}
                    <small>{group.items.length}</small>
                  </span>
                  <Arrow $isOpen={isOpen}>
                    <Icon name="chevron_down" />
                  </Arrow>
                </GroupButton>
                <GroupBody hidden={!isOpen}>{group.items.map((faq) => renderQuestion(faq, false))}</GroupBody>
              </div>
            )
          })}
        </Groups>
      </>
    )
  }

  return (
    <div>
      <Head>
        <h2>자주 묻는 질문</h2>
        <p>대출을 처음 알아볼 때 가장 많이 묻는 질문이에요.</p>
      </Head>
      <SearchBox>
        <SearchField
          value={keyword}
          onChange={handleKeywordChange}
          placeholder="궁금한 단어로 찾기 (예: 신용점수, 중도상환)"
          label="질문 검색"
        />
      </SearchBox>
      {renderList()}
      <FaqAskBox />
    </div>
  )
}

export default FaqList
