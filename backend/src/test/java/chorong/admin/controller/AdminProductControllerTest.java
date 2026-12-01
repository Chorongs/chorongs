package chorong.admin.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.entity.Admin;
import chorong.admin.entity.AdminRole;
import chorong.admin.entity.AdminStatus;
import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminProductService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 상품 1개 전체 값 보기 (신고 상품 확인), 숨기기 (ADMIN-11) 주소 공격 요청 테스트 (B4, B2)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminProductControllerTest {

	private AdminRepository adminRepository;
	private AdminProductService adminProductService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		adminProductService = mock(AdminProductService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminProductController(adminProductService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_상품_전체_값을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		productWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_상품_전체_값을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		productWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_상품_전체_값을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		productWithoutSession();

		// Then
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 회원_세션으로_상품_전체_값을_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		productAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_상품_전체_값을_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		productAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_상품_전체_값을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		productAsMember();

		// Then
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 세션_없이_숨기기를_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		hideWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_숨기기를_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		hideWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_숨기기를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		hideWithoutSession();

		// Then
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 회원_세션으로_숨기기를_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		hideAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_숨기기를_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		hideAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_숨기기를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		hideAsMember();

		// Then
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 모르는_상태_값이면_400() throws Exception {
		// Given: 관리자 세션, 상태 DELETED (도우미 안에서)

		// When, Then
		hideUnknownStatus().andExpect(status().isBadRequest());
	}

	@Test
	void 모르는_상태_값이면_INVALID_INPUT() throws Exception {
		// Given: 관리자 세션, 상태 DELETED (도우미 안에서)

		// When, Then
		hideUnknownStatus().andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 모르는_상태_값이면_서비스를_부르지_않는다() throws Exception {
		// Given: 관리자 세션, 상태 DELETED (도우미 안에서)

		// When
		hideUnknownStatus();

		// Then
		verifyNoInteractions(adminProductService);
	}

	private ResultActions productWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/products/1"));
	}

	private ResultActions productAsMember() throws Exception {
		return mockMvc.perform(get("/api/admin/products/1").session(memberSession()));
	}

	private ResultActions hideWithoutSession() throws Exception {
		return mockMvc.perform(patch("/api/admin/products/1/status").contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"HIDDEN\",\"memo\":\"이상함\"}"));
	}

	private ResultActions hideAsMember() throws Exception {
		return mockMvc.perform(patch("/api/admin/products/1/status").session(memberSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"HIDDEN\",\"memo\":\"이상함\"}"));
	}

	private ResultActions hideUnknownStatus() throws Exception {
		return mockMvc.perform(patch("/api/admin/products/1/status").session(adminSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"DELETED\"}"));
	}

	private static MockHttpSession memberSession() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return session;
	}

	// 로그인한 지 얼마 안 된 정상 관리자 세션 (DB에도 정상)
	private MockHttpSession adminSession() {
		Admin admin = mock(Admin.class);
		when(admin.getAdminStatus()).thenReturn(AdminStatus.ACTIVE);
		when(admin.getAdminRole()).thenReturn(AdminRole.MANAGER);
		when(adminRepository.findById(any())).thenReturn(Optional.of(admin));
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(1L, "관리자", AdminRole.MANAGER, LocalDateTime.now()));
		return session;
	}
}
