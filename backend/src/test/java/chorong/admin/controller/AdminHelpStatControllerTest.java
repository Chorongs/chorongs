package chorong.admin.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.entity.Admin;
import chorong.admin.entity.AdminRole;
import chorong.admin.entity.AdminStatus;
import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminHelpStatService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 도움말 평가 현황 주소 공격 요청 테스트 (ADMIN-15, B4, B2): 관리자 세션 없이 401, 회원 세션 403, 모르는 종류 400
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminHelpStatControllerTest {

	private AdminRepository adminRepository;
	private AdminHelpStatService adminHelpStatService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		adminHelpStatService = mock(AdminHelpStatService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminHelpStatController(adminHelpStatService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_평가_현황을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		statsWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_평가_현황을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		statsWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_평가_현황을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		statsWithoutSession();

		// Then
		verifyNoInteractions(adminHelpStatService);
	}

	@Test
	void 회원_세션으로_평가_현황을_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		statsAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_평가_현황을_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		statsAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_평가_현황을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		statsAsMember();

		// Then
		verifyNoInteractions(adminHelpStatService);
	}

	@Test
	void 모르는_도움말_종류면_400() throws Exception {
		// Given: 관리자 세션, type QNA (도우미 안에서)

		// When, Then
		statsUnknownType().andExpect(status().isBadRequest());
	}

	@Test
	void 모르는_도움말_종류면_INVALID_INPUT() throws Exception {
		// Given: 관리자 세션, type QNA (도우미 안에서)

		// When, Then
		statsUnknownType().andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 모르는_도움말_종류면_서비스를_부르지_않는다() throws Exception {
		// Given: 관리자 세션, type QNA (도우미 안에서)

		// When
		statsUnknownType();

		// Then
		verifyNoInteractions(adminHelpStatService);
	}

	@Test
	void 도움말_종류가_없으면_400() throws Exception {
		// Given: 관리자 세션, type 없음

		// When, Then
		mockMvc.perform(get("/api/admin/help-stats").session(adminSession())).andExpect(status().isBadRequest());
	}

	private ResultActions statsWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/help-stats").param("type", "FAQ"));
	}

	private ResultActions statsAsMember() throws Exception {
		return mockMvc.perform(get("/api/admin/help-stats").param("type", "FAQ").session(memberSession()));
	}

	private ResultActions statsUnknownType() throws Exception {
		return mockMvc.perform(get("/api/admin/help-stats").param("type", "QNA").session(adminSession()));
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
		when(adminRepository.findById(any())).thenReturn(Optional.of(admin));
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(1L, "관리자", AdminRole.MANAGER, LocalDateTime.now()));
		return session;
	}
}
