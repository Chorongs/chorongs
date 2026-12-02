package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

import chorong.admin.entity.AdminRole;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 가입 승인, 역할 바꾸기 (ADMIN-08) 입력 검사 (B2): 역할은 꼭 있어야 함 (모르는 값은 본문 형식 오류 400)
 */
class AdminRoleRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 역할이_있으면_통과() {
		// Given
		AdminRoleRequestDTO dto = new AdminRoleRequestDTO(AdminRole.MANAGER);

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 역할이_null이면_거절() {
		// Given
		AdminRoleRequestDTO dto = new AdminRoleRequestDTO(null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
