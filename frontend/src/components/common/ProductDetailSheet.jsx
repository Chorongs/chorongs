import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import * as myApi from '../../api/myApi'
import * as productApi from '../../api/productApi'
import { getDocTypeByJob, getDocTypeBySearch } from '../../constants/docs'
import { CREDIT_BAND_LABEL, FEATURE_LABEL, MONTHS_DEFAULT, REPAY_METHOD_CODE, getKnownFeatures } from '../../constants/options'
import useAuthStore from '../../store/useAuthStore'
import useCompareStore, { getComparePage, getCompareBase, getCompareBlock, getPickBaseSlot } from '../../store/useCompareStore'
import { useRecommendStore } from '../../store/useRecommendStore'
import useUiStore from '../../store/useUiStore'
import ReasonList from '../recommend/ReasonList'
import { Button, CompareButton, EmptyBox, IconButton, Tag } from '../../styles/common'
import { formatMoney, formatRate, labelOf } from '../../utils/format'
import { FALLBACK_AMOUNT_MAN } from '../../utils/loanMath'
import requireLogin from '../../utils/requireLogin'
import { lockScroll, unlockScroll } from '../../utils/scrollLock'
import Icon from '../ui/Icon'
import Modal from '../ui/Modal'
import BaseDateBadge from './BaseDateBadge'
import Disclaimer from './Disclaimer'
import LikeButton from './LikeButton'
import EligibilityNotice from './EligibilityNotice'
import MoneyText from './MoneyText'
import RateText from './RateText'
import ReportDialog from './ReportDialog'

// CM-07 상품 상세 창: 주소가 안 바뀌는 팝업 (Layout에서 한 번만 그림). 열림은 useUiStore(sheetProductId)
// 열리면 상품 상세(API-02)를 받고 조회 기록(API-05)을 보낸다. 조회 기록 실패는 화면에 안 보인다.
// 열려 있는 동안 뒤 화면 스크롤을 잠근다.
// 모양은 시안과 같게: 제목 줄 오른쪽 닫기 → 금리·한도·기간 3칸 → 구획(h4 + 표) → 버튼 줄 → 기준일, 고지
//
// [찜하기] LikeButton (CM-06)을 버튼 줄 첫 칸에 연결함 (버튼 줄: 찜하기 / + 비교 / 이자 계산)
// [+ 비교]: 이 상품을 비교 화면에 넣고 바로 이동 (startCompare가 true면 창 닫고 이동, false면 알림만). 맞춤 추천, 상품 찾기, 찜한 대출 화면에서만 보이고, sheetFrom이 'ranking'이면 숨김 (랭킹에서는 비교 안 함)
// 회원이면 최근 본 대출 기록 myApi.postRecentView (API-21, 실패는 안내 안 함)
// TODO(MEM-08, CHORONG-42): 최근 본 서버 API가 아직 develop에 없음 (2026-11-17 기준 42번은 로그인, 가입만 합쳐짐: 최근 본 MEM-08, 찜 MEM-04, 비교 내역 MEM-10 없음). 서버가 올라오면 위 기록을 연결한다.
// 머리 닫기 X 왼쪽 [사이렌 신고] (게시 상품만): 회원이면 신고 창 ReportDialog (CM-16), 비회원이면 로그인 안내 창 (requireLogin)
// 상품명이 길면 상품명 칸만 줄이 늘고 버튼은 그대로 / 아이콘만 두면 상품 경고로 읽힐 수 있어 '신고' 글자를 같이 둠
// 이미 신고한 상품(reported), 방금 신고한 상품은 회색 [신고함], 누르면 신고 완료 알림
// 신고 창은 상세 창 Modal 바깥 바로 뒤에 그림 (안에 두면 Esc, Tab이 상세 창까지 같이 움직임)
// '기타 상품 정보' 맨 끝 '필요 서류' 줄 [필요 서류 보기 ›]: 서버 값과 상관없이 모든 상품에 보임. 누르면 도움말 필요 서류 체크리스트(HP-05)로 이동 (CHORONG-63)
//   맞춤 추천에서 연 창은 추천받은 직업, 상품 찾기(/search)에서는 고른 지원 대상, 용도에 맞는 유형을 같이 넘김. 그 밖에는 마지막에 고른 유형
// 내 조건 안내 EligibilityNotice (CM-08), 추천 이유 ReasonList (RC-09), [이자 계산] 금액(추천 입력 lastInput.need와 한도 중 작은 값)은 CHORONG-45에서 연결됨
const SOURCE_LABEL = { KINFA: '서민금융진흥원', FSS: '금융감독원' }
const REPORT_LOGIN_TEXT = '상품 신고는 회원 전용이에요.' // 로그인 안내 창 상황 글 (CM-17)
const REPORTED_TEXT = '이 상품을 신고했어요. 상품마다 한 번만 신고할 수 있어요' // 신고 완료 문구 (CM-07)

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`

const TopBar = styled.div`
  display: flex;
  justify-content: flex-end;
`

const Head = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 12px;
`

const HeadInfo = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`

const Org = styled.span`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  font-weight: 700;
`

const Name = styled.h3`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  font-size: var(--fs-h3);
  font-weight: 800;
`

// 금리, 최대 한도, 최대 기간 3칸 (칸 사이 2px 틈은 바탕색으로)
const Tiles = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px;
  overflow: hidden;
  border-radius: var(--r-md);
  background: var(--line);
`

const Tile = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 16px 18px;
  background: var(--mist);
`

const TileLabel = styled.small`
  color: var(--cocoa);
  font-size: var(--fs-xs);
  font-weight: 700;
`

const TileValue = styled.b`
  color: ${({ $isRate }) => ($isRate ? 'var(--brand-text)' : 'inherit')};
  font-family: var(--f-num);
  font-size: var(--fs-xl);
  font-weight: 900;
  letter-spacing: -0.01em;
  white-space: nowrap;
`

const Memo = styled.span`
  color: var(--cocoa);
  font-family: var(--f-ui);
  font-size: var(--fs-sm);
  font-weight: 700;
`

const Unit = styled.small`
  margin-left: 2px;
  font-family: var(--f-ui);
  font-size: var(--fs-xs);
  font-weight: 800;
`

const Hint = styled.p`
  color: var(--cocoa);
  font-size: var(--fs-sm);
  line-height: 1.55;
`

const SectionBox = styled.section`
  margin-top: 6px;
`

const SectionTitle = styled.h4`
  margin: 16px 0 4px;
  font-size: var(--fs-base);
  font-weight: 800;
`

// 표: 왼쪽 이름 130px, 오른쪽 값. 줄마다 아래 구분선
const Kv = styled.dl`
  display: grid;
  grid-template-columns: 130px minmax(0, 1fr);
  dt,
  dd {
    padding: 9px 0;
    border-bottom: 1px solid var(--line);
    font-size: var(--fs-sm);
  }
  dt {
    color: var(--cocoa);
    font-weight: 600;
  }
  dd {
    overflow-wrap: anywhere;
    color: var(--ink);
    font-weight: 700;
  }
`

const BandValue = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`

const ExternalLink = styled.a`
  color: var(--brand-text);
  font-weight: 700;
`

// '필요 서류' 줄의 링크 (사이트 링크와 같은 모양)
const DocLink = styled(Link)`
  color: var(--brand-text);
  font-weight: 700;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
`

// 버튼 줄 칸 수: [+ 비교]가 있으면 3칸(찜하기 / + 비교 / 이자 계산), 없으면 2칸(찜하기 / 이자 계산)
const Actions = styled.div`
  display: grid;
  grid-template-columns: repeat(${({ $count }) => $count}, minmax(0, 1fr));
  gap: 8px;
`

// 머리 오른쪽 버튼 묶음 ([신고] [X]): 줄어들지 않음
const HeadActions = styled.div`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
`

// [사이렌 신고]: 눈에 띄게 빨간 글자, 높이는 닫기 버튼과 같은 36 / 신고했으면 회색 [신고함]
const ReportButton = styled.button.attrs({ type: 'button' })`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: ${({ $isDone }) => ($isDone ? 'var(--muted)' : 'var(--bad)')};
  font-size: var(--fs-md);
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--t-fast);
  &:hover {
    background: ${({ $isDone }) => ($isDone ? 'var(--mist)' : 'var(--bad-soft)')};
  }
`

const Status = styled.p`
  padding: 36px 0;
  color: var(--cocoa);
  text-align: center;
`

function getTagValues(product, tagType) {
  return (product.tags ?? []).filter((tag) => tag.tagType === tagType).map((tag) => tag.tagValue)
}

// 범위 글: 둘 다 있으면 'a ~ b', 한쪽만 있으면 '이상', '이하'. 둘 다 없으면 null
function getRangeText(min, max, suffix, prefix = '') {
  if (min != null && max != null) return `${prefix}${min}${suffix} ~ ${prefix}${max}${suffix}`
  if (min != null) return `${prefix}${min}${suffix} 이상`
  if (max != null) return `${prefix}${max}${suffix} 이하`
  return null
}

// 금리 범위 글: '4.50% ~ 9.80%', 같으면 '3.60% · 고정', 없으면 '금리는 기관 문의'
function getRateRangeText(min, max) {
  if (min == null && max == null) return '금리는 기관 문의'
  const low = formatRate(min ?? max)
  const high = formatRate(max ?? min)
  return low === high ? `${low}% · 고정` : `${low}% ~ ${high}%`
}

// 중도상환수수료: 0 → '없음', 숫자 → '최대 n%', 값 없음 → '기관 문의'
function getPrepayText(prepayFeeMax) {
  if (typeof prepayFeeMax !== 'number') return '기관 문의'
  if (prepayFeeMax === 0) return '없음'
  return `최대 ${formatRate(prepayFeeMax)}%`
}

// 구획별 표 줄. 값 없는 칸은 줄째 숨기고(content가 false/null), 줄이 하나도 없는 구획은 구획째 숨긴다.
function buildSections(product, docLink) {
  const isFss = product.source === 'FSS'
  const repay = getTagValues(product, 'REPAY')
  const target = getTagValues(product, 'TARGET')
  const purpose = getTagValues(product, 'PURPOSE')
  const limitTag = getTagValues(product, 'AMOUNT')[0]
  const features = getKnownFeatures(product.features).map((code) => FEATURE_LABEL[code])
  const ageText = getRangeText(product.ageMin, product.ageMax, '세', '만 ')
  const creditText = getRangeText(product.creditMin, product.creditMax, '점')
  const info = product.applyInfo

  const sections = [
    {
      title: '상품 요건',
      rows: [
        {
          label: '대출 한도',
          content: typeof product.limitAmount === 'number' ? formatMoney(product.limitAmount) : (limitTag ?? '한도는 기관 문의'),
        },
        { label: '금리 (연)', content: getRateRangeText(product.rateMin, product.rateMax) },
        typeof product.termMax === 'number' && { label: '대출 기간', content: `최대 ${product.termMax}개월` },
        repay.length > 0 && { label: '상환 방식', content: repay.join(' · ') },
        { label: '중도상환수수료', content: getPrepayText(product.prepayFeeMax) },
      ],
    },
    {
      title: '지원 대상 요건',
      rows: [
        target.length > 0 && { label: '신청 대상', content: target.join(', ') },
        product.targetDetail && { label: '요건', content: product.targetDetail },
        purpose.length > 0 && { label: '자금 용도', content: purpose.join(', ') },
        // 금감원 상품의 나이, 소득, 연체 조건은 값이 없어 기관 확인으로 안내
        (isFss || ageText) && { label: '나이 조건', content: isFss ? '기관 확인' : ageText },
        (isFss || product.incomeNote) && { label: '소득 조건', content: isFss ? '기관 확인' : product.incomeNote },
        creditText && { label: '신용점수 기준', content: creditText },
        isFss && { label: '연체 조건', content: '기관 확인' },
        !isFss && product.extraCond && { label: '그 밖의 조건', content: product.extraCond },
      ],
    },
    {
      title: '기타 상품 정보',
      rows: [
        SOURCE_LABEL[product.source] && { label: '정보 제공', content: SOURCE_LABEL[product.source] },
        info?.applyMethod && { label: '신청 방법', content: info.applyMethod },
        info?.joinWay && { label: '가입 방법', content: info.joinWay },
        info?.contact && { label: '연락처', content: info.contact },
        info?.siteUrl && { label: '사이트', content: getSiteContent(info.siteUrl) },
        features.length > 0 && { label: '특징', content: features.join(', ') },
        // 서버 값과 상관없이 모든 상품에 항상 보이는 줄 (신청 정보가 없는 상품도 체크리스트로 갈 수 있게)
        { label: '필요 서류', content: docLink },
      ],
    },
  ]

  return sections
    .map((section) => ({ ...section, rows: section.rows.filter(Boolean) }))
    .filter((section) => section.rows.length > 0)
}

// 사이트 주소는 http(s)만 링크로, 새 창 (E9). 다른 모양은 글자로만 보여 준다.
function getSiteContent(siteUrl) {
  if (!/^https?:\/\//i.test(siteUrl)) return siteUrl
  return (
    <ExternalLink href={siteUrl} target="_blank" rel="noopener noreferrer">
      {siteUrl}
    </ExternalLink>
  )
}

// [이자 계산]으로 계산기(/calc)에 넘기는 값
// 금액: 필요 금액(추천받은 적 있으면 lastInput.need, 없으면 1,000만원)과 한도 중 작은 값(원) / 기간: 36개월과 최대 기간 중 작은 값 / 금리: 범위 중간값 / 방식: 첫 상환 방식
function buildCalcState(product, needMan) {
  const limit = product.limitAmount > 0 ? product.limitAmount : Infinity
  const rates = [product.rateMin, product.rateMax].filter((rate) => typeof rate === 'number')
  const interestRate = rates.length > 0 ? Number((rates.reduce((a, b) => a + b, 0) / rates.length).toFixed(2)) : null
  const firstRepay = getTagValues(product, 'REPAY')[0]

  return {
    loanAmount: Math.min(needMan, limit) * 10000,
    loanMonths: Math.min(MONTHS_DEFAULT, product.termMax > 0 ? product.termMax : MONTHS_DEFAULT),
    interestRate,
    repayMethod: REPAY_METHOD_CODE[firstRepay] ?? 'EQUAL_PI',
  }
}

function CloseButton({ onClose }) {
  return (
    <IconButton aria-label="닫기" onClick={onClose}>
      <Icon name="close" />
    </IconButton>
  )
}

function ProductDetail({ product, onClose, onReport }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const sheetFrom = useUiStore((state) => state.sheetFrom)
  const startCompare = useCompareStore((state) => state.startCompare)
  // 비교 화면에서 칸을 고르러 나온 중이면 남겨 둔 상품은 'A 담음' / 그 상품과 용도, 상환 방식이 안 겹치면 '비교 불가' (상품 한 줄과 같은 표시)
  const pickLabel = useCompareStore((state) => getPickBaseSlot(state, product.productId))
  const isNo = useCompareStore((state) => {
    const base = getCompareBase(state)
    return base !== null && base.productId !== product.productId && getCompareBlock(base, product) !== null
  })
  const hasCompare = getComparePage(pathname) !== null && sheetFrom !== 'ranking' && product.productStatus === 'ON'
  const lastNeed = useRecommendStore((state) => state.lastInput?.need)
  const lastJob = useRecommendStore((state) => state.lastInput?.job)
  const needMan = lastNeed > 0 ? lastNeed : FALLBACK_AMOUNT_MAN
  const sector = getTagValues(product, 'SECTOR')[0]
  const showToast = useUiStore((state) => state.showToast)

  const head = (
    <Head>
      <HeadInfo>
        <Org>{sector ? `${product.companyName} · ${sector}` : product.companyName}</Org>
        <Name>
          {product.productName}
          {product.productStatus === 'CLOSED' && <Tag $variant="warn">판매 종료</Tag>}
        </Name>
      </HeadInfo>
      <HeadActions>
        {product.productStatus === 'ON' &&
          (product.reported ? (
            <ReportButton $isDone onClick={() => showToast(REPORTED_TEXT)}>
              <Icon name="siren" size={16} />
              신고함
            </ReportButton>
          ) : (
            <ReportButton aria-label="이 상품 신고하기" onClick={onReport}>
              <Icon name="siren" size={16} />
              신고
            </ReportButton>
          ))}
        <CloseButton onClose={onClose} />
      </HeadActions>
    </Head>
  )

  // 숨긴 상품은 상품명과 안내만 (찜, 최근 본, 비교 내역에서 열 때)
  if (product.productStatus === 'HIDDEN') {
    return (
      <Body>
        {head}
        <EmptyBox>지금은 볼 수 없는 상품이에요</EmptyBox>
      </Body>
    )
  }

  const bandRates = product.bandRates ?? []
  const hasRate = product.rateMin != null || product.rateMax != null

  const handleCalc = () => navigate('/calc', { state: buildCalcState(product, needMan) })

  // 필요 서류 체크리스트가 처음 보여 줄 유형 (정할 수 없으면 null)
  const getParamList = (name) => (new URLSearchParams(search).get(name) ?? '').split(',').map((value) => value.trim())
  let docType = null
  if (sheetFrom === 'recommend') docType = getDocTypeByJob(lastJob)
  else if (pathname === '/search') docType = getDocTypeBySearch(getParamList('target'), getParamList('purpose'))

  const docLink = (
    <DocLink to="/help/docs" state={docType ? { docType } : null}>
      필요 서류 보기 ›
    </DocLink>
  )

  // 비교 화면에 넣고 바로 이동 (상품 한 줄의 [+ 비교]와 같음). 용도, 상환 방식이 안 맞으면 알림만 띄우고 그대로
  const handleCompare = () => {
    if (startCompare(product)) {
      onClose()
      navigate('/compare')
    }
  }

  return (
    <Body>
      {head}

      <Tiles>
        <Tile>
          <TileLabel>금리</TileLabel>
          <TileValue $isRate>
            {hasRate ? (
              <RateText min={product.rateMin} max={product.rateMax} hasFixedLabel weight={900} unitSize="xs" />
            ) : (
              <Memo>금리는 기관 문의</Memo>
            )}
          </TileValue>
        </Tile>
        <Tile>
          <TileLabel>최대 한도</TileLabel>
          <TileValue>
            {typeof product.limitAmount === 'number' ? (
              <MoneyText value={product.limitAmount} weight={900} unitSize="xs" />
            ) : (
              <Memo>{getTagValues(product, 'AMOUNT')[0] ?? '한도는 기관 문의'}</Memo>
            )}
          </TileValue>
        </Tile>
        <Tile>
          <TileLabel>최대 기간</TileLabel>
          <TileValue>
            {typeof product.termMax === 'number' ? (
              <>
                {product.termMax}
                <Unit>개월</Unit>
              </>
            ) : (
              '-'
            )}
          </TileValue>
        </Tile>
      </Tiles>

      <EligibilityNotice productId={product.productId} productStatus={product.productStatus} />
      {sheetFrom === 'recommend' && <ReasonList productId={product.productId} />}

      {product.grouped && <Hint>조합마다 금리 다름, 가까운 취급기관 문의</Hint>}

      {bandRates.length > 0 && (
        <SectionBox>
          <SectionTitle>신용 구간별 금리</SectionTitle>
          <Kv>
            {bandRates.map((band) => (
              <BandRow key={band.creditBand} band={band} />
            ))}
          </Kv>
          <Hint>
            {bandRates.some((band) => band.rateSource === 'ESTIMATED') &&
              '추정은 공시된 값이 아니라 추정한 값이에요. '}
            실제 금리는 기관 심사로 정해져요.
          </Hint>
        </SectionBox>
      )}

      {buildSections(product, docLink).map((section) => (
        <SectionBox key={section.title}>
          <SectionTitle>{section.title}</SectionTitle>
          <Kv>
            {section.rows.map((row) => (
              <KvRow key={row.label} label={row.label} content={row.content} />
            ))}
          </Kv>
        </SectionBox>
      ))}

      <Actions $count={hasCompare ? 3 : 2}>
        <LikeButton productId={product.productId} hasLabel />
        {hasCompare && (
          <CompareButton
            $variant="outline"
            $state={pickLabel ? 'in' : isNo ? 'no' : undefined}
            aria-pressed={Boolean(pickLabel)}
            onClick={handleCompare}
          >
            {pickLabel ? `${pickLabel} 담음` : isNo ? '비교 불가' : '+ 비교'}
            {pickLabel && <Icon name="close" size={15} />}
          </CompareButton>
        )}
        {/* data-leave-to: 대출 비교 중이면 이동하기 전에 벗어나기 확인 창을 먼저 (Layout) */}
        <Button data-leave-to="/calc" onClick={handleCalc}>
          이자 계산
          <Icon name="arrow" size={13} />
        </Button>
      </Actions>

      <BaseDateBadge date={product.baseDate} />
      <Disclaimer>실제 심사 결과가 아닌 참고용 정보이고, 예상 금리는 공시된 범위예요.</Disclaimer>
    </Body>
  )
}

function KvRow({ label, content }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{content}</dd>
    </>
  )
}

function BandRow({ band }) {
  return (
    <>
      <dt>{labelOf(CREDIT_BAND_LABEL, band.creditBand)}</dt>
      <dd>
        <BandValue>
          <RateText min={band.rateMin} max={band.rateMax} />
          {band.rateSource === 'ESTIMATED' && <Tag $variant="warn">추정</Tag>}
        </BandValue>
      </dd>
    </>
  )
}

function ProductDetailSheet() {
  const productId = useUiStore((state) => state.sheetProductId)
  const closeProduct = useUiStore((state) => state.closeProduct)

  // 받은 결과에 어느 상품, 몇 번째 시도였는지 같이 적어 두면 '불러오는 중'을 따로 저장하지 않고 알 수 있다.
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ id: null, attempt: 0, product: null, errorStatus: null })
  // 신고 창이 열린 상품 번호 (null이면 닫힘). 상세 창이 닫히거나 다른 상품으로 바뀌면 그리는 중에 바로 닫음
  const [reportFor, setReportFor] = useState(null)
  if (reportFor !== null && reportFor !== productId) setReportFor(null)

  // 상품 상세 받기 (E3: 실패하면 문구 + [다시 시도])
  useEffect(() => {
    if (productId === null) return undefined
    let isCancelled = false
    productApi
      .getProduct(productId)
      .then((product) => {
        if (!isCancelled) setResult({ id: productId, attempt, product, errorStatus: null })
      })
      .catch((error) => {
        if (!isCancelled) {
          setResult({ id: productId, attempt, product: null, errorStatus: error.response?.status ?? 0 })
        }
      })
    return () => {
      isCancelled = true
    }
  }, [productId, attempt])

  // 조회 기록은 열릴 때 한 번 (다시 시도에는 다시 보내지 않음). 실패해도 화면에 안 보임
  useEffect(() => {
    if (productId === null) return
    productApi.postProductView(productId).catch(() => {})
    if (useAuthStore.getState().status === 'member') myApi.postRecentView(productId).catch(() => {})
  }, [productId])

  // 열려 있는 동안 뒤 화면 스크롤 잠금
  useEffect(() => {
    if (productId === null) return undefined
    lockScroll()
    return unlockScroll
  }, [productId])

  if (productId === null) return null

  const isLoading = result.id !== productId || result.attempt !== attempt

  let body
  if (isLoading) {
    body = (
      <Body>
        <TopBar>
          <CloseButton onClose={closeProduct} />
        </TopBar>
        <Status role="status">불러오는 중이에요</Status>
      </Body>
    )
  } else if (result.product) {
    const handleReport = () => requireLogin(() => setReportFor(productId), REPORT_LOGIN_TEXT)
    body = <ProductDetail product={result.product} onClose={closeProduct} onReport={handleReport} />
  } else {
    body = (
      <Body>
        <TopBar>
          <CloseButton onClose={closeProduct} />
        </TopBar>
        {result.errorStatus === 404 ? (
          <EmptyBox>찾을 수 없는 상품이에요</EmptyBox>
        ) : (
          <EmptyBox>
            상품 정보를 불러오지 못했어요
            <Button $size="sm" $variant="outline" onClick={() => setAttempt((count) => count + 1)}>
              다시 시도
            </Button>
          </EmptyBox>
        )}
      </Body>
    )
  }

  // 신고했거나 이미 신고한 상품(409)이면 창을 닫고 머리의 신고 버튼을 회색 [신고함]으로
  const handleReported = () => {
    setReportFor(null)
    setResult((prev) => ({ ...prev, product: { ...prev.product, reported: true } }))
  }

  return (
    <>
      <Modal isOpen onClose={closeProduct} label="상품 상세" isTop showClose={false} isTallOnMobile>
        {body}
      </Modal>
      {reportFor === productId && result.product && (
        <ReportDialog productId={productId} onClose={() => setReportFor(null)} onReported={handleReported} />
      )}
    </>
  )
}

export default ProductDetailSheet
