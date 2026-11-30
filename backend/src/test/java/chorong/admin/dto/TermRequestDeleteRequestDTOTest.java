package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.stream.LongStream;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 용어 추가 요청 지우기 (ADMIN-13) 입력 검사 (B2, B10): 번호 1개부터 100개까지만
 */
class TermRequestDeleteRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 지울_번호가_없으면_거절() {
		// Given
		TermRequestDeleteRequestDTO dto = new TermRequestDeleteRequestDTO(List.of());

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 지울_번호가_100개를_넘으면_거절() {
		// Given
		List<Long> ids = LongStream.rangeClosed(1, 101).boxed().toList();
		TermRequestDeleteRequestDTO dto = new TermRequestDeleteRequestDTO(ids);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
