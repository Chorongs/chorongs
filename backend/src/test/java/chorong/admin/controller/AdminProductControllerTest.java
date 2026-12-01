package chorong.admin.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminProductService;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 상품 1개 전체 값 보기 (신고 상품 확인), 숨기기 (ADMIN-11) 주소 공격 요청 테스트 (B4)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminProductControllerTest {

	private AdminProductService adminProductService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminProductService = mock(AdminProductService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminProductController(adminProductService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(mock(AdminRepository.class)))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_상품_전체_값을_부르면_401() throws Exception {
		// Given, When, Then
		mockMvc.perform(get("/api/admin/products/1"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 회원_세션으로_상품_전체_값을_부르면_403() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(get("/api/admin/products/1").session(session))
				.andExpect(status().isForbidden());
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 세션_없이_숨기기를_부르면_401() throws Exception {
		// Given, When, Then
		mockMvc.perform(patch("/api/admin/products/1/status").contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"HIDDEN\",\"memo\":\"이상함\"}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(adminProductService);
	}
}
