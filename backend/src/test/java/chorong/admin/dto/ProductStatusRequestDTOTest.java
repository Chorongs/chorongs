package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import chorong.product.entity.ProductStatus;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 상품 숨기기, 다시 보이기 (ADMIN-11) 입력 검사 (B2): 허용할 형식만 정의
 */
class ProductStatusRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 상태가_없으면_거절() {
		// Given
		ProductStatusRequestDTO dto = new ProductStatusRequestDTO(null, null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 메모가_100자를_넘으면_거절() {
		// Given
		ProductStatusRequestDTO dto = new ProductStatusRequestDTO(ProductStatus.HIDDEN, "가".repeat(101));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
