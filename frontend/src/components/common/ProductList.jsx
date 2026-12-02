import styled from 'styled-components'
import { EmptyBox } from '../../styles/common'
import ProductRow from './ProductRow'

// CM-05 상품 목록: ProductRow 반복 / 빈 상태 (목록이 있을 때와 같은 자리)
// items: ProductSummaryDTO 목록 (key는 상품 번호) / from: 상세 창을 어디서 열었는지 ('recommend' 또는 생략)
// 많으면 쪽 나눔 (E7)은 부르는 쪽이 Pager (UI-28)로 함
// getRowProps (선택): (product, index) => ProductRow에 더 넘길 props (맞춤 추천 4위부터의 rank, matchRate, CHORONG-45)
// 목록 폭이 줄 모양을 정한다: ProductRow가 이 목록(plist)의 폭 720, 480 이하에서 바뀜
const List = styled.ul`
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line);
  container-type: inline-size;
  container-name: plist;
`

function ProductList({ items = [], from = null, emptyText = '조건에 맞는 상품이 없어요', getRowProps = null }) {
  if (items.length === 0) return <EmptyBox>{emptyText}</EmptyBox>

  return (
    <List>
      {items.map((product, index) => (
        <li key={product.productId}>
          <ProductRow product={product} from={from} {...(getRowProps?.(product, index) ?? {})} />
        </li>
      ))}
    </List>
  )
}

export default ProductList
