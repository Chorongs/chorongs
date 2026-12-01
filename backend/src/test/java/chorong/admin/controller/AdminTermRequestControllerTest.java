package chorong.admin.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminTermRequestService;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;

/*
 * 용어 추가 요청 주소 공격 요청 테스트 (B4): 관리자 세션 없이는 목록도 지우기도 401
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminTermRequestControllerTest {

	private AdminTermRequestService adminTermRequestService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminTermRequestService = mock(AdminTermRequestService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminTermRequestController(adminTermRequestService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(mock(AdminRepository.class)))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_용어_요청_목록을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_용어_요청_목록을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_용어_요청_목록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		listWithoutSession();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	@Test
	void 세션_없이_용어_요청을_지우면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		deleteWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_용어_요청을_지우면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		deleteWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_용어_요청을_지워도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		deleteWithoutSession();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	private ResultActions listWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/term-requests"));
	}

	private ResultActions deleteWithoutSession() throws Exception {
		return mockMvc.perform(delete("/api/admin/term-requests")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"requestIds\":[1]}"));
	}
}
