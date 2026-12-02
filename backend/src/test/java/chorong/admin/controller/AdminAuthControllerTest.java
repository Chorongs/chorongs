package chorong.admin.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.dto.AdminLoginRequestDTO;
import chorong.admin.dto.AdminResponseDTO;
import chorong.admin.service.AdminAuthService;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.util.RequestLimiter;

/*
 * 관리자 토큰 요청, 토큰 로그인, 해제 Controller 테스트
 * 로그인 성공 시 세션 아이디 새로 발급, 실패 시 그대로 (B5) / 입력 검사 (B2) / 같은 이메일 60초에 한 번 (B17)
 * RequestLimiter는 실제 객체, Service는 Mockito 가짜
 */
class AdminAuthControllerTest {

	private static final String LOGIN_BODY = "{\"email\": \"admin@test.com\", \"token\": \"123456\"}";

	private AdminAuthService adminAuthService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminAuthService = mock(AdminAuthService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminAuthController(adminAuthService, new RequestLimiter()))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---------- 토큰 로그인 POST /api/admin/auth ----------

	@Test
	void 로그인에_성공하면_세션_아이디가_바뀜() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		String before = session.getId();
		when(adminAuthService.login(any(), any(AdminLoginRequestDTO.class)))
				.thenReturn(AdminResponseDTO.builder().adminId(1L).build());

		// When
		login(session);

		// Then
		assertNotEquals(before, session.getId());
	}

	@Test
	void 로그인에_실패하면_세션_아이디가_그대로() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		String before = session.getId();
		when(adminAuthService.login(any(), any(AdminLoginRequestDTO.class)))
				.thenThrow(new BusinessException(ErrorCode.INVALID_INPUT, "토큰이 맞지 않아요"));

		// When
		login(session);

		// Then
		assertEquals(before, session.getId());
	}

	@Test
	void 로그인_토큰이_6자리_숫자가_아니면_400() throws Exception {
		// Given
		String body = "{\"email\": \"admin@test.com\", \"token\": \"12ab\"}";

		// When, Then
		mockMvc.perform(post("/api/admin/auth").contentType(MediaType.APPLICATION_JSON).content(body))
				.andExpect(status().isBadRequest());
	}

	// ---------- 토큰 요청 POST /api/admin/auth/token ----------

	@Test
	void 토큰_요청_이메일_형식이_아니면_400() throws Exception {
		// Given: 이메일 형식 아님 (인자로 넘김)

		// When, Then
		requestToken("not-email").andExpect(status().isBadRequest());
	}

	@Test
	void 토큰_요청_이메일_형식이_아니면_INVALID_INPUT() throws Exception {
		// Given: 이메일 형식 아님 (인자로 넘김)

		// When, Then
		requestToken("not-email").andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 토큰_요청_입력_오류면_서비스를_부르지_않는다() throws Exception {
		// Given: 이메일 형식 아님 (인자로 넘김)

		// When
		requestToken("not-email");

		// Then
		verifyNoInteractions(adminAuthService);
	}

	@Test
	void 토큰_요청이_정상이면_204() throws Exception {
		// Given: setUp에서 RequestLimiter를 새로 만들어 이 이메일은 처음 요청 (인자로 넘김)

		// When, Then
		requestToken("admin@test.com").andExpect(status().isNoContent());
	}

	@Test
	void 대소문자만_다른_같은_이메일로_60초_안에_다시_요청하면_429() throws Exception {
		// Given
		requestToken("admin@test.com");

		// When, Then
		requestToken("Admin@Test.COM").andExpect(status().isTooManyRequests());
	}

	@Test
	void 같은_이메일로_60초_안에_다시_요청하면_TOO_MANY_REQUESTS() throws Exception {
		// Given
		requestToken("admin@test.com");

		// When, Then
		requestToken("admin@test.com").andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
	}

	// ---------- 해제 DELETE /api/admin/auth ----------

	@Test
	void 해제하면_204() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();

		// When, Then
		mockMvc.perform(delete("/api/admin/auth").session(session)).andExpect(status().isNoContent());
	}

	@Test
	void 해제는_지금_세션으로_서비스_logout을_부른다() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();

		// When
		mockMvc.perform(delete("/api/admin/auth").session(session));

		// Then
		verify(adminAuthService).logout(session);
	}

	private ResultActions login(MockHttpSession session) throws Exception {
		return mockMvc.perform(post("/api/admin/auth").session(session)
				.contentType(MediaType.APPLICATION_JSON).content(LOGIN_BODY));
	}

	private ResultActions requestToken(String email) throws Exception {
		return mockMvc.perform(post("/api/admin/auth/token")
				.contentType(MediaType.APPLICATION_JSON).content("{\"email\": \"" + email + "\"}"));
	}
}
