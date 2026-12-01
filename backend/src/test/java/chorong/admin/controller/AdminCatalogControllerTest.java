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
import chorong.admin.service.AdminCatalogService;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 반영 이력별 바뀐 상품 주소 공격 요청 테스트 (B4)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminCatalogControllerTest {

	private AdminCatalogService adminCatalogService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminCatalogService = mock(AdminCatalogService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminCatalogController(adminCatalogService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(mock(AdminRepository.class)))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_이력별_바뀐_상품을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		productsWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_이력별_바뀐_상품을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		productsWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_이력별_바뀐_상품을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		productsWithoutSession();

		// Then
		verifyNoInteractions(adminCatalogService);
	}

	@Test
	void 회원_세션으로_이력별_상품_1개를_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		productAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_이력별_상품_1개를_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		productAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_이력별_상품_1개를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		productAsMember();

		// Then
		verifyNoInteractions(adminCatalogService);
	}

	private ResultActions productsWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/catalog/versions/10/products"));
	}

	private ResultActions productAsMember() throws Exception {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return mockMvc.perform(get("/api/admin/catalog/versions/10/products/7").session(session));
	}
}
