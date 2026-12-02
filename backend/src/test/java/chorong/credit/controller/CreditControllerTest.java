package chorong.credit.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.common.exception.GlobalExceptionHandler;
import chorong.credit.dto.CreditCheckRequestDTO;
import chorong.credit.dto.CreditCheckResponseDTO;
import chorong.credit.entity.CreditBand;
import chorong.credit.service.CreditService;

/*
 * 신용 셀프 진단 (CREDIT-01) Controller 입력 검사 테스트 (B2): 형식이 틀리면 400 INVALID_INPUT, 서비스 안 부름
 * 비회원도 부를 수 있는지(로그인 확인 주소 아님)는 WebConfigTest에서 확인
 */
class CreditControllerTest {

	private static final String URL = "/api/diagnosis/credit";
	private static final String VALID_BODY =
			"{\"answers\": [{\"questionNo\": 1, \"choices\": [2]}, {\"questionNo\": 5, \"choices\": []}]}";

	private CreditService creditService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		creditService = mock(CreditService.class);
		mockMvc = MockMvcBuilders.standaloneSetup(new CreditController(creditService))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---------- 정상 ----------

	@Test
	void 올바른_답이면_200() throws Exception {
		// Given
		givenResult();

		// When, Then
		check(VALID_BODY).andExpect(status().isOk());
	}

	// ---------- answers ----------

	@Test
	void answers가_없으면_400() throws Exception {
		// Given
		String body = "{}";

		// When, Then
		check(body).andExpect(status().isBadRequest());
	}

	@Test
	void answers가_없으면_INVALID_INPUT() throws Exception {
		// Given
		String body = "{}";

		// When, Then
		check(body).andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 입력_오류면_서비스를_부르지_않는다() throws Exception {
		// Given
		String body = "{}";

		// When
		check(body);

		// Then
		verifyNoInteractions(creditService);
	}

	// ---------- 문항 1개의 답 ----------

	@Test
	void 문항_번호가_11이면_400() throws Exception {
		// Given: 목록 안 항목 검사도 Controller에서 걸리는지 보는 대표 사례 (항목별 규칙은 CreditCheckRequestDTOTest)

		// When, Then
		check(oneAnswer("{\"questionNo\": 11, \"choices\": [1]}")).andExpect(status().isBadRequest());
	}

	@Test
	void 보기_번호가_숫자가_아니면_400() throws Exception {
		// Given: 본문 형식 오류라 DTO 검사 전에 걸림

		// When, Then
		check(oneAnswer("{\"questionNo\": 1, \"choices\": [\"abc\"]}")).andExpect(status().isBadRequest());
	}

	private void givenResult() {
		when(creditService.checkCredit(any(CreditCheckRequestDTO.class)))
				.thenReturn(new CreditCheckResponseDTO(850, CreditBand.BAND2, List.of(), false));
	}

	// 답 1개짜리 본문
	private static String oneAnswer(String answer) {
		return "{\"answers\": [" + answer + "]}";
	}

	private ResultActions check(String body) throws Exception {
		return mockMvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body));
	}
}
