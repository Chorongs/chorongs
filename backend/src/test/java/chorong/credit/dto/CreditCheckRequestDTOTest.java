package chorong.credit.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

import chorong.credit.dto.CreditCheckRequestDTO.AnswerItem;
import jakarta.validation.Validation;
import jakarta.validation.Validator;

/*
 * 신용 셀프 진단 (CREDIT-01) 입력 검사 (B2): 답 목록 최대 10개, 문항 번호 1~10, 보기 최대 4개, 보기 번호 0~6
 * 문항마다 허용하는 보기 번호는 Service에서 확인 (여기서는 형식만)
 */
class CreditCheckRequestDTOTest {

	private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

	@Test
	void 올바른_답이면_통과() {
		// Given: '잘 모르겠어요' [0], 문항 5 대출 없음 [] 포함
		CreditCheckRequestDTO dto = request(new AnswerItem(1, List.of(0)), new AnswerItem(5, List.of()));

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 답이_10개면_통과() {
		// Given
		List<AnswerItem> answers = new ArrayList<>();
		for (int i = 1; i <= 10; i++) {
			answers.add(new AnswerItem(i, List.of(1)));
		}
		CreditCheckRequestDTO dto = new CreditCheckRequestDTO(answers);

		// When, Then
		assertEquals(0, validator.validate(dto).size());
	}

	@Test
	void 답_목록이_null이면_거절() {
		// Given
		CreditCheckRequestDTO dto = new CreditCheckRequestDTO(null);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 답이_11개면_거절() {
		// Given
		List<AnswerItem> answers = new ArrayList<>();
		for (int i = 1; i <= 11; i++) {
			// 문항 번호는 1부터 10 안에 두어 개수 검사만 걸리게
			answers.add(new AnswerItem(Math.min(i, 10), List.of(1)));
		}
		CreditCheckRequestDTO dto = new CreditCheckRequestDTO(answers);

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 문항_번호가_null이면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(null, List.of(1)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 문항_번호가_0이면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(0, List.of(1)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 문항_번호가_11이면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(11, List.of(1)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 보기_목록이_null이면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(1, null));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 보기가_5개면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(5, List.of(1, 2, 3, 4, 5)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 보기_번호가_null이면_거절() {
		// Given: List.of는 null을 못 넣어서 Arrays.asList 사용
		CreditCheckRequestDTO dto = request(new AnswerItem(1, Arrays.asList((Integer) null)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 보기_번호가_음수면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(1, List.of(-1)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	@Test
	void 보기_번호가_7이면_거절() {
		// Given
		CreditCheckRequestDTO dto = request(new AnswerItem(1, List.of(7)));

		// When, Then
		assertEquals(1, validator.validate(dto).size());
	}

	// 답 목록으로 요청 만들기
	private static CreditCheckRequestDTO request(AnswerItem... answers) {
		return new CreditCheckRequestDTO(Arrays.asList(answers));
	}
}
