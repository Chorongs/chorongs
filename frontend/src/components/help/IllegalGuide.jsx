import styled from 'styled-components'
import {
  ILLEGAL_CHECKS,
  ILLEGAL_HERO,
  ILLEGAL_LAWS,
  ILLEGAL_LIMITS,
  ILLEGAL_NOTICE,
  ILLEGAL_STEPS,
  ILLEGAL_TYPES,
} from '../../constants/illegal'
import Disclaimer from '../common/Disclaimer'
import Icon from '../ui/Icon'
import ContactCard from './ContactCard'

// HP-06 불법 금융 대응 (SCR-14, /help/illegal): 서버 요청 없는 고정 글 (constants/illegal.js)
// 보이는 것: 3단계 카드 / 불법 유형과 대응 6개 / 법이 이렇게 지켜줘요 4줄 / 추심 법적 한계 2x2 / 대출 전 확인 2x2 / 도움 받을 수 있는 곳 (ContactCard)
// 글은 글자로만 출력 (E1). '법률 자문 아님' 고지를 맨 아래에 둠
const Hero = styled.section`
  padding: 28px;
  border-radius: var(--r-lg);
  background: var(--mist);
  small {
    color: var(--cocoa);
    font-size: var(--fs-sm);
    font-weight: 700;
  }
  h2 {
    margin-top: 8px;
    font-size: var(--fs-h3);
    font-weight: 800;
    line-height: 1.4;
  }
  & > p {
    margin-top: 8px;
    color: var(--ink-2);
  }
  @media (max-width: 899px) {
    padding: 20px;
  }
`

// 5칸: 카드 / 화살표 / 카드 / 화살표 / 카드 (모바일은 1칸씩 세로, 화살표는 아래 방향)
const Steps = styled.ol`
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr) auto minmax(0, 1fr);
  gap: 6px;
  align-items: stretch;
  margin-top: 16px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const StepItem = styled.li`
  display: flex;
`

const Step = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  padding: 22px;
  border-radius: var(--r-md);
  background: var(--paper);
  b {
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  p {
    margin-top: 8px;
    color: var(--ink-2);
    font-size: var(--fs-md);
    line-height: 1.6;
  }
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const StepHead = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  & > span:last-child {
    display: flex;
    color: var(--brand-text);
  }
`

const StepNo = styled.span`
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--brand);
  color: var(--on-brand);
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: 900;
  line-height: 1;
`

const StepArrow = styled.li`
  display: grid;
  place-items: center;
  color: var(--brand-text);
  @media (max-width: 899px) {
    transform: rotate(90deg);
  }
`

const Section = styled.section`
  margin-top: 40px;
  & > h3 {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    font-size: var(--fs-xl);
    font-weight: 800;
    &::before {
      content: '';
      width: 4px;
      height: 18px;
      border-radius: 2px;
      background: var(--brand);
    }
  }
`

const TypeGrid = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const TypeCard = styled.li`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const TypeTitle = styled.b`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: var(--fs-lg);
  font-weight: 800;
  line-height: 1.45;
  & > span {
    display: flex;
    margin-top: 2px;
    color: var(--bad);
  }
`

const Action = styled.div`
  margin-top: auto;
  padding: 12px 16px;
  border-radius: var(--r-sm);
  background: var(--mist);
  small {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--good);
    font-size: var(--fs-xs);
    font-weight: 800;
  }
  p {
    margin-top: 4px;
    color: var(--ink-2);
    font-size: var(--fs-md);
    line-height: 1.6;
  }
`

const LawList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: 8px;
`

const LawItem = styled.li`
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: var(--r-sm);
  color: var(--ink-2);
  font-size: var(--fs-md);
  line-height: 1.6;
  b {
    color: var(--ink);
    font-weight: 800;
  }
  & > span:first-child {
    display: flex;
    margin-top: 2px;
    color: var(--good);
  }
`

const TwoColumns = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 40px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const InfoCard = styled.section`
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  background: var(--paper);
  & > h3 {
    margin-bottom: 12px;
    font-size: var(--fs-lg);
    font-weight: 800;
  }
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const Tiles = styled.ul`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
`

const Tile = styled.li`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding: 16px 18px;
  border-radius: var(--r-sm);
  background: var(--mist);
  b {
    font-size: var(--fs-lg);
    font-weight: 800;
    line-height: 1.35;
  }
  small {
    color: var(--ink-2);
    font-size: var(--fs-sm);
    line-height: 1.5;
  }
`

// 타일 위 동그라미: 추심 한계는 아이콘(연주황), 대출 전 확인은 번호(연초록)
const TileMark = styled.span`
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin-bottom: 6px;
  border-radius: 50%;
  background: ${({ $isNumber }) => ($isNumber ? 'var(--good-soft)' : 'var(--brand-soft)')};
  color: ${({ $isNumber }) => ($isNumber ? 'var(--good)' : 'var(--brand-text)')};
  font-family: var(--f-num);
  font-size: var(--fs-md);
  font-weight: 900;
`

const NoticeBox = styled.div`
  margin-top: 16px;
`

function IllegalGuide() {
  return (
    <div>
      <Hero aria-label={ILLEGAL_HERO.label}>
        <small>{ILLEGAL_HERO.label}</small>
        <h2>
          {ILLEGAL_HERO.titleLines.map((line, index) => (
            <span key={line}>
              {index > 0 && <br />}
              {line}
            </span>
          ))}
        </h2>
        <p>{ILLEGAL_HERO.text}</p>
        <Steps aria-label="대응 순서">
          {ILLEGAL_STEPS.map((step, index) => (
            <StepCard key={step.no} step={step} hasArrow={index < ILLEGAL_STEPS.length - 1} />
          ))}
        </Steps>
      </Hero>

      <Section>
        <h3>불법 유형과 대응 방법</h3>
        <TypeGrid>
          {ILLEGAL_TYPES.map((type) => (
            <TypeCard key={type.title}>
              <TypeTitle>
                <span>
                  <Icon name="x_circle" />
                </span>
                {type.title}
              </TypeTitle>
              <Action>
                <small>
                  <Icon name="check_circle" size={14} />
                  이렇게 대응하세요
                </small>
                <p>{type.action}</p>
              </Action>
            </TypeCard>
          ))}
        </TypeGrid>
      </Section>

      <Section>
        <h3>법이 이렇게 지켜줘요</h3>
        <LawList>
          {ILLEGAL_LAWS.map((parts) => (
            <LawItem key={parts[0].text}>
              <span>
                <Icon name="check_circle" />
              </span>
              <span>
                {parts.map((part) => (part.isBold ? <b key={part.text}>{part.text}</b> : part.text))}
              </span>
            </LawItem>
          ))}
        </LawList>
      </Section>

      <TwoColumns>
        <InfoCard>
          <h3>추심에도 법적 한계가 있어요</h3>
          <Tiles>
            {ILLEGAL_LIMITS.map((limit) => (
              <Tile key={limit.title}>
                <TileMark>
                  <Icon name={limit.icon} size={17} />
                </TileMark>
                <b>{limit.title}</b>
                <small>
                  {limit.text}
                  {limit.sub && (
                    <>
                      <br />
                      {limit.sub}
                    </>
                  )}
                </small>
              </Tile>
            ))}
          </Tiles>
        </InfoCard>
        <InfoCard>
          <h3>대출 받기 전 꼭 확인하세요</h3>
          <Tiles as="ol">
            {ILLEGAL_CHECKS.map((check, index) => (
              <Tile key={check.title}>
                <TileMark $isNumber>{index + 1}</TileMark>
                <b>{check.title}</b>
                <small>{check.text}</small>
              </Tile>
            ))}
          </Tiles>
        </InfoCard>
      </TwoColumns>

      <Section>
        <h3>도움 받을 수 있는 곳</h3>
        <ContactCard />
        <NoticeBox>
          <Disclaimer>{ILLEGAL_NOTICE}</Disclaimer>
        </NoticeBox>
      </Section>
    </div>
  )
}

// 단계 카드 한 장 + 뒤따르는 화살표 (마지막 단계는 화살표 없음)
function StepCard({ step, hasArrow }) {
  return (
    <>
      <StepItem>
        <Step>
          <StepHead>
            <StepNo>{step.no}</StepNo>
            <span>
              <Icon name={step.icon} />
            </span>
          </StepHead>
          <b>{step.title}</b>
          <p>{step.text}</p>
        </Step>
      </StepItem>
      {hasArrow && (
        <StepArrow aria-hidden="true">
          <Icon name="chevron_right" />
        </StepArrow>
      )}
    </>
  )
}

export default IllegalGuide
