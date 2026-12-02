package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 확인 후 사이트에 반영 (ADMIN-04) 입력 검사 (B2): 고른 상품 번호 1개 이상 (목록 안에 null 번호 없음), 기준 버전 필수
 */
class PublishRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 번호와_기준_버전이_있으면_통과() {
		// Given
		PublishRequestDTO dto = new PublishRequestDTO(List.of(10L, 20L), 5L);

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 번호_목록이_null이면_거절() {
		// Given
		PublishRequestDTO dto = new PublishRequestDTO(null, 5L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 번호_목록이_비면_거절() {
		// Given
		PublishRequestDTO dto = new PublishRequestDTO(List.of(), 5L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 번호_목록에_null이_있으면_거절() {
		// Given: List.of는 null을 못 넣어서 Arrays.asList 사용
		PublishRequestDTO dto = new PublishRequestDTO(Arrays.asList(10L, null), 5L);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 기준_버전이_null이면_거절() {
		// Given
		PublishRequestDTO dto = new PublishRequestDTO(List.of(10L), null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}
}
