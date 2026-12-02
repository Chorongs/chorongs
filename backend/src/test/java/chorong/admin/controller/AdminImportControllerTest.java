package chorong.admin.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminImportService;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 바뀐 상품 미리 보기 (ADMIN-04, API-60) 주소 공격 요청 테스트 (B4)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminImportControllerTest {

	private AdminImportService adminImportService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminImportService = mock(AdminImportService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminImportController(adminImportService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(mock(AdminRepository.class)))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_미리_보기를_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		previewWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_미리_보기를_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		previewWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_미리_보기를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		previewWithoutSession();

		// Then
		verifyNoInteractions(adminImportService);
	}

	@Test
	void 회원_세션으로_미리_보기를_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		previewAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_미리_보기를_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		previewAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_미리_보기를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		previewAsMember();

		// Then
		verifyNoInteractions(adminImportService);
	}

	private ResultActions previewWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/imports/3/items/9"));
	}

	private ResultActions previewAsMember() throws Exception {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return mockMvc.perform(get("/api/admin/imports/3/items/9").session(session));
	}
}
