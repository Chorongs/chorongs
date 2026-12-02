package chorong.admin.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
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

import chorong.admin.dto.AdminJoinRequestDTO;
import chorong.admin.dto.AdminJoinResponseDTO;
import chorong.admin.entity.AdminStatus;
import chorong.admin.service.AdminJoinService;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.util.RequestLimiter;

/*
 * 관리자 가입 인증 토큰, 가입 신청 Controller 테스트
 * 첫 관리자(바로 로그인)만 세션 아이디 새로 발급, 승인 대기는 그대로 (B5) / 입력 검사 (B2) / 가입 인증 토큰은 같은 이메일, 같은 IP 각각 60초에 한 번 (B10, B17)
 * RequestLimiter는 실제 객체(테스트마다 새로 만들어 요청 기록이 비어 있음), Service는 Mockito 가짜
 */
class AdminJoinControllerTest {

	private static final String JOIN_BODY =
			"{\"email\": \"admin@test.com\", \"name\": \"관리자\", \"token\": \"123456\"}";

	private AdminJoinService adminJoinService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminJoinService = mock(AdminJoinService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminJoinController(adminJoinService, new RequestLimiter()))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---------- 가입 신청 POST /api/admin/join ----------

	@Test
	void 첫_관리자로_가입하면_세션_아이디가_바뀜() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		String before = session.getId();
		givenJoinResult(AdminStatus.ACTIVE);

		// When
		join(session, JOIN_BODY);

		// Then
		assertNotEquals(before, session.getId());
	}

	@Test
	void 승인_대기로_가입하면_세션_아이디가_그대로() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		String before = session.getId();
		givenJoinResult(AdminStatus.PENDING);

		// When
		join(session, JOIN_BODY);

		// Then
		assertEquals(before, session.getId());
	}

	@Test
	void 승인_대기_가입도_200() throws Exception {
		// Given
		givenJoinResult(AdminStatus.PENDING);

		// When, Then
		join(new MockHttpSession(), JOIN_BODY).andExpect(status().isOk());
	}

	@Test
	void 가입_토큰이_6자리_숫자가_아니면_400() throws Exception {
		// Given
		String body = "{\"email\": \"admin@test.com\", \"name\": \"관리자\", \"token\": \"12345\"}";

		// When, Then
		join(new MockHttpSession(), body).andExpect(status().isBadRequest());
	}

	@Test
	void 가입_이름이_1자면_400() throws Exception {
		// Given
		String body = "{\"email\": \"admin@test.com\", \"name\": \"관\", \"token\": \"123456\"}";

		// When, Then
		join(new MockHttpSession(), body).andExpect(status().isBadRequest());
	}

	@Test
	void 가입_입력_오류면_서비스를_부르지_않는다() throws Exception {
		// Given
		String body = "{\"email\": \"not-email\", \"name\": \"관리자\", \"token\": \"123456\"}";

		// When
		join(new MockHttpSession(), body);

		// Then
		verifyNoInteractions(adminJoinService);
	}

	// ---------- 가입 인증 토큰 POST /api/admin/join/token ----------

	@Test
	void 가입_인증_토큰_이메일_형식이_아니면_400() throws Exception {
		// Given: 이메일 형식 아님 (인자로 넘김)

		// When, Then
		requestJoinToken("not-email").andExpect(status().isBadRequest());
	}

	@Test
	void 가입_인증_토큰_이메일_형식이_아니면_INVALID_INPUT() throws Exception {
		// Given: 이메일 형식 아님 (인자로 넘김)

		// When, Then
		requestJoinToken("not-email").andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 가입_인증_토큰이_정상이면_204() throws Exception {
		// Given: setUp에서 RequestLimiter를 새로 만들어 이 이메일, IP는 처음 요청 (이메일은 인자로 넘김)

		// When, Then
		requestJoinToken("admin@test.com").andExpect(status().isNoContent());
	}

	@Test
	void 다른_IP라도_대소문자만_다른_같은_이메일로_60초_안에_다시_가입_인증_토큰을_요청하면_429() throws Exception {
		// Given
		requestJoinToken("admin@test.com", "10.0.0.1");

		// When, Then: IP 제한이 아니라 이메일 제한에 걸리는지 보려고 IP를 바꿈
		requestJoinToken("Admin@Test.COM", "10.0.0.2").andExpect(status().isTooManyRequests());
	}

	@Test
	void 다른_이메일이라도_같은_IP로_60초_안에_다시_가입_인증_토큰을_요청하면_429() throws Exception {
		// Given
		requestJoinToken("first@test.com", "10.0.0.1");

		// When, Then: 이메일 제한이 아니라 IP 제한에 걸리는지 보려고 이메일을 바꿈
		requestJoinToken("second@test.com", "10.0.0.1").andExpect(status().isTooManyRequests());
	}

	private void givenJoinResult(AdminStatus status) {
		when(adminJoinService.join(any(), any(AdminJoinRequestDTO.class)))
				.thenReturn(new AdminJoinResponseDTO(status));
	}

	private ResultActions join(MockHttpSession session, String body) throws Exception {
		return mockMvc.perform(post("/api/admin/join").session(session)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions requestJoinToken(String email) throws Exception {
		return requestJoinToken(email, "127.0.0.1");
	}

	private ResultActions requestJoinToken(String email, String remoteAddr) throws Exception {
		return mockMvc.perform(post("/api/admin/join/token")
				.with(request -> {
					request.setRemoteAddr(remoteAddr);
					return request;
				})
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"email\": \"" + email + "\", \"name\": \"관리자\"}"));
	}
}
