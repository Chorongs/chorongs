package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 되돌리기 (ADMIN-05) 입력 검사 (B2): 되돌릴 이력 번호, 기준 버전 필수
 */
class RollbackRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 이력_번호와_기준_버전이_있으면_통과() {
		// Given
		RollbackRequestDTO dto = new RollbackRequestDTO(3L, 5L);

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 이력_번호가_null이면_거절() {
		// Given
		RollbackRequestDTO dto = new RollbackRequestDTO(null, 5L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 기준_버전이_null이면_거절() {
		// Given
		RollbackRequestDTO dto = new RollbackRequestDTO(3L, null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
