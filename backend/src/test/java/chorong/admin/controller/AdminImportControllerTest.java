package chorong.admin.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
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
		// Given, When, Then
		mockMvc.perform(get("/api/admin/imports/3/items/9"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(adminImportService);
	}

	@Test
	void 회원_세션으로_미리_보기를_부르면_403() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(get("/api/admin/imports/3/items/9").session(session))
				.andExpect(status().isForbidden());
		verifyNoInteractions(adminImportService);
	}
}
