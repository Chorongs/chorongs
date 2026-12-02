package chorong.admin.dto;

import chorong.admin.entity.ChangeType;
import chorong.admin.entity.ProductSnapshot;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 반영 이력 1건에서 바뀐 상품 1개 (반영 이력 줄을 눌렀을 때 목록, 그중 상품 1개)
 * beforeData: 바뀌기 전 값 JSON 글 그대로 (product_snapshot.before_data, 키는 DB 칼럼 이름). 목록에서는 null, 상품 1개에서만 채움
 *   신규(ADD)는 null / 숨기기, 다시 보이기, 자동 판매 종료는 {"product_status": 값}만 있음 (다시 게시 ADMIN-10은 disclose_end도)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HistoryProductResponseDTO {
	private Long productId;
	private String productName;
	private String companyName;
	private ProductStatus productStatus;	// 지금 상태
	private ChangeType changeType;			// ADD 신규, CHANGE 변경, REMOVE 판매 종료, HIDE 숨김, SHOW 다시 보이기
	private String beforeData;

	/** 변경 기록 + 지금 상품 (상품 행이 없으면 이름, 상태는 null) / withBefore면 바뀌기 전 값도 담음 */
	public static HistoryProductResponseDTO from(ProductSnapshot snapshot, LoanProduct product, boolean withBefore) {
		return HistoryProductResponseDTO.builder()
				.productId(snapshot.getProductId())
				.productName(product == null ? null : product.getProductName())
				.companyName(product == null ? null : product.getCompanyName())
				.productStatus(product == null ? null : product.getProductStatus())
				.changeType(snapshot.getChangeType())
				.beforeData(withBefore ? snapshot.getBeforeData() : null)
				.build();
	}
}
