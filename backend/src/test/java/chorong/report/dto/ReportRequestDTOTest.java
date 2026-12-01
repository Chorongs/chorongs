package chorong.report.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 상품 신고 (SUE-01) 입력 검사 (B2): 허용할 형식만 정의
 */
class ReportRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 사유가_없으면_거절() {
		// Given
		ReportRequestDTO dto = new ReportRequestDTO(null, null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

}
