package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.stream.LongStream;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 도움말 의견 지우기 (ADMIN-14) 입력 검사 (B2, B10): 번호 1개부터 100개까지만
 */
class AdminQuestionDeleteRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 지울_번호가_없으면_거절() {
		// Given
		AdminQuestionDeleteRequestDTO dto = new AdminQuestionDeleteRequestDTO(List.of());

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 지울_번호가_100개를_넘으면_거절() {
		// Given
		List<Long> ids = LongStream.rangeClosed(1, 101).boxed().toList();
		AdminQuestionDeleteRequestDTO dto = new AdminQuestionDeleteRequestDTO(ids);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
