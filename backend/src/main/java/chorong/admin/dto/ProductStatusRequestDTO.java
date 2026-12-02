package chorong.admin.dto;

import chorong.product.entity.ProductStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 상품 숨기기, 다시 보이기 요청 (ADMIN-11, API-49)
 * status: HIDDEN, ON만 (CLOSED는 Service에서 400, 모르는 값은 본문 형식 오류로 400)
 * memo: 앞뒤 공백을 지운 뒤 100자, 미처리 신고가 없는 상품을 숨길 때는 필수 (둘 다 Service에서 확인)
 * 동시 요청은 상품 행 잠금 + '지금 상태일 때만 바꾸기'로 막음 (다른 상품의 변경과는 상관없음)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProductStatusRequestDTO {

	@NotNull
	private ProductStatus status;

	private String memo;
}
