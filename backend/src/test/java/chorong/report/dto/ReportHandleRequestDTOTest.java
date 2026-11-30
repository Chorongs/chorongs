package chorong.report.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import chorong.report.entity.ReportResult;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 신고 상품 처리 (SUE-02) 입력 검사 (B2): 허용할 형식만 정의
 */
class ReportHandleRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 처리_결과가_없으면_거절() {
		// Given
		ReportHandleRequestDTO dto = new ReportHandleRequestDTO(null, null, null, 1L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 메모가_100자를_넘으면_거절() {
		// Given
		ReportHandleRequestDTO dto = new ReportHandleRequestDTO(ReportResult.OK, "가".repeat(101), null, 1L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 마지막_신고_번호가_없으면_거절() {
		// Given
		ReportHandleRequestDTO dto = new ReportHandleRequestDTO(ReportResult.OK, null, null, null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
