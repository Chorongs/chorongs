import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import {
  DOC_BY_TYPE,
  DOC_COMMON,
  DOC_ISSUERS,
  DOC_SEARCH_FILTER,
  DOC_TYPES,
  getDocCheer,
  getDocProgress,
  getSafeDocType,
} from '../../constants/docs'
import useDocStore from '../../store/useDocStore'
import useUiStore from '../../store/useUiStore'
import { Button, Chip } from '../../styles/common'
import Checkbox from '../ui/Checkbox'
import Icon from '../ui/Icon'

// HP-05 필요 서류 체크리스트 (SCR-13, /help/docs): 서버 요청 없음 (서류 목록은 constants/docs.js, 체크는 useDocStore)
// 보이는 것: 유효기간 팁 / 준비 진행(벽돌 + 응원 문구 + [서류에 맞는 상품 찾기]) / 유형 칩 / 체크 목록 + 발급처 / 서류 설명
// 체크, 유형을 바꾸면 바로 브라우저(localStorage)에 저장되고 도우미 준비율에도 반영된다. 체크는 유형별로 따로 (공통 서류 포함)
// 상품 상세 창의 [필요 서류 보기]가 유형(location.state.docType)을 넘기면 그 유형으로 열림
// 다 채웠을 때만 보이는 [서류에 맞는 상품 찾기]: 유형별 필터(DOC_SEARCH_FILTER)를 걸고 /search로 이동 + 알림
// 발급처 외부 링크는 코드 안 고정 목록(DOC_ISSUERS)만, 새 창 + rel="noopener noreferrer" (E9)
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
`

const Tip = styled.p`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--brand-soft);
  color: var(--ink-2);
  font-size: var(--fs-md);
  font-weight: 600;
  & > span:first-child {
    color: var(--brand-text);
  }
`

const Progress = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  padding: 18px 22px;
  border: 1px solid ${({ $isDone }) => ($isDone ? 'var(--brand)' : 'var(--line)')};
  border-radius: var(--r-md);
  background: ${({ $isDone }) => ($isDone ? 'var(--brand-soft)' : 'transparent')};
`

const Bricks = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`

const Brick = styled.i`
  width: 30px;
  height: 18px;
  border: 1px solid ${({ $isOn }) => ($isOn ? 'var(--brand)' : 'var(--line-2)')};
  border-radius: var(--r-xs);
  background: ${({ $isOn }) => ($isOn ? 'var(--brand)' : 'var(--mist)')};
  transform: ${({ $isOn }) => ($isOn ? 'translateY(-2px)' : 'none')};
  transition: background 0.25s, transform 0.25s;
`

const ProgressText = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 160px;
  b {
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  span {
    color: var(--cocoa);
    font-size: var(--fs-sm);
  }
`

const TypeChips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
`

const Columns = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 20px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Column = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px;
  border-radius: var(--r-md);
  background: var(--mist);
  h3 {
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const DocList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 12px;
`

// 공통 부품 Checkbox(UI-12)의 글자 크기가 시안의 서류 칸(이름 15, 안내 12)과 달라 이 칸 안에서만 맞춤
const DocItem = styled.li`
  display: flex;
  flex-direction: column;
  gap: 6px;
  & label > span {
    gap: 0;
  }
  & label > span > span:first-child {
    color: var(--ink);
    font-size: var(--fs-base);
  }
  & label > span > span:last-child {
    font-size: var(--fs-xs);
    font-weight: 500;
    line-height: 1.6;
  }
`

const IssuerLink = styled.a`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  width: max-content;
  margin-left: 27px;
  padding: 4px 10px;
  border: 1px solid var(--line-2);
  border-radius: var(--r-pill);
  background: var(--paper);
  color: var(--brand-text);
  font-size: var(--fs-xs);
  font-weight: 700;
`

const Description = styled.section`
  margin-top: 16px;
  padding: 20px 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  h3 {
    margin-bottom: 8px;
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  dl {
    display: grid;
    grid-template-columns: minmax(0, 220px) minmax(0, 1fr);
    gap: 8px 16px;
    font-size: var(--fs-md);
    line-height: 1.6;
  }
  dt {
    font-weight: 800;
  }
  dd {
    color: var(--ink-2);
  }
  @media (max-width: 899px) {
    dl {
      grid-template-columns: minmax(0, 1fr);
      gap: 2px;
    }
    dd {
      margin-bottom: 8px;
    }
  }
`

// dt, dd 짝을 한 묶음으로 두되 격자 칸은 그대로 쓰게 함
const Pair = styled.div`
  display: contents;
`

const Note = styled.p`
  margin-top: 16px;
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.65;
`

// 서류 칸 하나 (공통 서류 / 유형 서류): 체크 + 서류 이름 + 짧은 안내, 발급처가 있으면 아래에 [○○에서 발급하기]
function DocColumn({ title, docs, checks, onToggle }) {
  return (
    <Column aria-label={title}>
      <h3>{title}</h3>
      <DocList>
        {docs.map((doc) => {
          const issuerUrl = doc.issuer ? DOC_ISSUERS[doc.issuer] : null
          return (
            <DocItem key={doc.id}>
              <Checkbox
                checked={checks[doc.id] === true}
                onChange={() => onToggle(doc.id)}
                label={doc.name}
                description={doc.hint}
              />
              {issuerUrl && (
                <IssuerLink href={issuerUrl} target="_blank" rel="noopener noreferrer">
                  {doc.issuer}에서 발급하기
                  <Icon name="arrow" size={13} />
                </IssuerLink>
              )}
            </DocItem>
          )
        })}
      </DocList>
    </Column>
  )
}

function DocChecklist() {
  const navigate = useNavigate()
  const { pathname, state: linkState } = useLocation()
  const linkedType = linkState?.docType
  const storedType = useDocStore((state) => state.docType)
  const checks = useDocStore((state) => state.checks)
  const toggle = useDocStore((state) => state.toggle)
  const setType = useDocStore((state) => state.setType)
  const showToast = useUiStore((state) => state.showToast)

  // 유형은 정해진 목록만 (아니면 직장인)
  const docType = getSafeDocType(storedType)
  const typeChecks = checks[docType] ?? {}
  const typeDocs = DOC_BY_TYPE[docType]
  const { total, done } = getDocProgress(docType, typeChecks)
  const isDone = total > 0 && done === total

  // 넘겨받은 유형은 한 번만 적용 (state를 비워서 새로고침 때 사용자가 바꾼 유형을 덮지 않음)
  useEffect(() => {
    if (!DOC_TYPES.includes(linkedType)) return
    setType(linkedType)
    navigate(pathname, { replace: true, state: null })
  }, [linkedType, pathname, navigate, setType])

  // 전부 체크했을 때만 보이는 [서류에 맞는 상품 찾기]: 유형별 필터를 걸고 /search로 이동 + 알림
  const handleFind = () => {
    const filter = DOC_SEARCH_FILTER[docType]
    navigate(`/search?${filter.key}=${encodeURIComponent(filter.value)}`)
    showToast(`${docType} 서류에 맞는 상품만 골라 보여드려요`)
  }

  return (
    <div>
      <Head>
        <h2>필요 서류 체크리스트</h2>
        <p>상담 전에 미리 준비하면 시간이 줄어요. 체크한 항목은 이 브라우저에 저장돼요.</p>
      </Head>
      <Tip>
        <Icon name="bulb" />
        서류는 발급일 기준 유효기간이 있어요. 신청 직전에 한꺼번에 발급받으세요.
      </Tip>

      <Progress $isDone={isDone}>
        <Bricks aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <Brick key={index} $isOn={index < done} />
          ))}
        </Bricks>
        <ProgressText aria-live="polite">
          <b>{getDocCheer(done, total)}</b>
          <span>{`${docType} 기준 ${total}개 중 ${done}개 준비`}</span>
        </ProgressText>
        {isDone && (
          <Button $size="sm" onClick={handleFind}>
            서류에 맞는 상품 찾기
            <Icon name="arrow" size={13} />
          </Button>
        )}
      </Progress>

      <TypeChips role="group" aria-label="서류 유형">
        {DOC_TYPES.map((type) => (
          <Chip key={type} aria-pressed={type === docType} onClick={() => setType(type)}>
            {type}
          </Chip>
        ))}
      </TypeChips>

      <Columns>
        <DocColumn title="공통 서류" docs={DOC_COMMON} checks={typeChecks} onToggle={toggle} />
        <DocColumn title={`${docType} 서류`} docs={typeDocs} checks={typeChecks} onToggle={toggle} />
      </Columns>

      <Description>
        <h3>서류 설명</h3>
        <dl>
          {[...DOC_COMMON, ...typeDocs].map((doc) => (
            <Pair key={doc.id}>
              <dt>{doc.name}</dt>
              <dd>{doc.description}</dd>
            </Pair>
          ))}
        </dl>
      </Description>

      <Note>
        상품마다 필요한 서류가 달라요. 최종 목록은 금융회사 공식 안내에서 확인하세요. 대부분의 서류는 정부24, 홈택스,
        국민건강보험공단 누리집에서 발급할 수 있어요.
      </Note>
    </div>
  )
}

export default DocChecklist
