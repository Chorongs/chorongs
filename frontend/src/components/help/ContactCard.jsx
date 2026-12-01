import styled from 'styled-components'
import { ILLEGAL_CONTACTS, ILLEGAL_FINE } from '../../constants/illegal'
import useUiStore from '../../store/useUiStore'
import { IconButton } from '../../styles/common'
import Icon from '../ui/Icon'

// HP-07 기관 연락처 카드 (SCR-14): 기관 5곳 번호 + [복사] 버튼, 여섯째 칸은 파인 링크
// 복사 버튼 → 번호 복사 + 알림 / 복사에 실패하면 '길게 눌러 복사' 안내 (번호 글자는 한 번에 선택됨)
// 파인 링크는 새 창 + rel="noopener noreferrer" (E9)
const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  @media (max-width: 899px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

const Card = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 22px;
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  @media (max-width: 899px) {
    padding: 18px;
  }
`

const LinkCard = styled(Card).attrs({ as: 'a' })`
  &:hover {
    border-color: var(--brand);
  }
`

const IconBox = styled.span`
  display: block;
  height: 27px;
  margin-bottom: 8px;
  color: var(--brand-text);
`

const Name = styled.b`
  font-size: var(--fs-base);
  font-weight: 800;
`

const Text = styled.small`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 600;
`

const Tel = styled.span`
  margin-top: 8px;
  font-family: var(--f-num);
  font-size: var(--fs-h2);
  font-weight: 900;
  line-height: 1;
  letter-spacing: -0.01em;
  user-select: all;
`

const CopyButton = styled(IconButton)`
  position: absolute;
  top: 14px;
  right: 14px;
`

const Url = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: auto;
  padding-top: 10px;
  color: var(--brand-text);
  font-size: var(--fs-lg);
  font-weight: 800;
`

function ContactCard() {
  const showToast = useUiStore((state) => state.showToast)

  // 번호 복사: 브라우저가 막으면(주소가 https가 아니거나 권한 없음) 길게 눌러 복사하라고 안내
  const handleCopy = async (tel) => {
    try {
      await navigator.clipboard.writeText(tel)
      showToast(`${tel} 번호를 복사했어요`)
    } catch {
      showToast('복사하지 못했어요. 번호를 길게 눌러 복사해 주세요')
    }
  }

  return (
    <Grid>
      {ILLEGAL_CONTACTS.map((contact) => (
        <Card key={contact.tel}>
          <IconBox>
            <Icon name={contact.icon} size={20} />
          </IconBox>
          <Name>{contact.name}</Name>
          <Text>{contact.text}</Text>
          <Tel>{contact.tel}</Tel>
          <CopyButton aria-label={`${contact.name} ${contact.tel} 복사`} onClick={() => handleCopy(contact.tel)}>
            <Icon name="copy" />
          </CopyButton>
        </Card>
      ))}
      <LinkCard href={ILLEGAL_FINE.url} target="_blank" rel="noopener noreferrer">
        <IconBox>
          <Icon name="search" size={20} />
        </IconBox>
        <Name>{ILLEGAL_FINE.name}</Name>
        <Text>{ILLEGAL_FINE.text}</Text>
        <Url>
          {ILLEGAL_FINE.label}
          <Icon name="arrow" size={16} />
        </Url>
      </LinkCard>
    </Grid>
  )
}

export default ContactCard
