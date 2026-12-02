package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.annotation.Annotation;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/*
 * 관리자 탈퇴 확인용 이메일 (ADMIN-09) 입력 검사 (B2): 허용할 형식만 정의
 * 공백, 320자 초과는 이메일 형식 검사에도 같이 걸리므로 그 표시가 있는지만 확인
 */
class AdminRemoveRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 올바른_이메일이면_통과() {
		// Given
		AdminRemoveRequestDTO dto = new AdminRemoveRequestDTO("admin@test.com");

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 이메일이_null이면_거절() {
		// Given
		AdminRemoveRequestDTO dto = new AdminRemoveRequestDTO(null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 이메일이_공백이면_NotBlank로_거절() {
		// Given
		AdminRemoveRequestDTO dto = new AdminRemoveRequestDTO("   ");

		// When, Then
		assertTrue(hasViolation(dto, NotBlank.class));
	}

	@Test
	void 이메일_형식이_아니면_거절() {
		// Given
		AdminRemoveRequestDTO dto = new AdminRemoveRequestDTO("not-email");

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 이메일이_320자를_넘으면_Size로_거절() {
		// Given: 315자 + "@t.com" = 321자
		AdminRemoveRequestDTO dto = new AdminRemoveRequestDTO("a".repeat(315) + "@t.com");

		// When, Then
		assertTrue(hasViolation(dto, Size.class));
	}

	// 이 표시(annotation) 검사에 걸렸는지
	private boolean hasViolation(AdminRemoveRequestDTO dto, Class<? extends Annotation> type) {
		return validator.validate(dto).stream()
				.anyMatch(v -> type.isInstance(v.getConstraintDescriptor().getAnnotation()));
	}
}
