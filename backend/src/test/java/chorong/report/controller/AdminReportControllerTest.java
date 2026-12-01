package chorong.report.controller;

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
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;
import chorong.report.service.AdminReportService;

/*
 * 신고 상품 관리 (SUE-02) 주소 공격 요청 테스트 (B4, B2)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 * 숨기기 (ADMIN-11)는 AdminProductControllerTest, 모르는 칩은 AdminReportServiceImplTest
 */
class AdminReportControllerTest {

	private static final Long ADMIN_ID = 1L;

	private AdminRepository adminRepository;
	private AdminReportService adminReportService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		adminReportService = mock(AdminReportService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminReportController(adminReportService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_신고_목록을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_신고_목록을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_신고_목록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		listWithoutSession();

		// Then
		verifyNoInteractions(adminReportService);
	}

	@Test
	void 회원_세션으로_신고_처리를_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		handleAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_신고_처리를_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		handleAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_신고_처리를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		handleAsMember();

		// Then
		verifyNoInteractions(adminReportService);
	}

	@Test
	void 모르는_처리_결과면_400() throws Exception {
		// Given: 관리자 세션, 처리 결과 DELETE (도우미 안에서)

		// When, Then
		handleUnknownResult().andExpect(status().isBadRequest());
	}

	@Test
	void 모르는_처리_결과면_INVALID_INPUT() throws Exception {
		// Given: 관리자 세션, 처리 결과 DELETE (도우미 안에서)

		// When, Then
		handleUnknownResult().andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 모르는_처리_결과면_서비스를_부르지_않는다() throws Exception {
		// Given: 관리자 세션, 처리 결과 DELETE (도우미 안에서)

		// When
		handleUnknownResult();

		// Then
		verifyNoInteractions(adminReportService);
	}

	private ResultActions listWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/reports"));
	}

	private ResultActions handleAsMember() throws Exception {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return mockMvc.perform(patch("/api/admin/reports/1").session(session).contentType(MediaType.APPLICATION_JSON)
				.content("{\"result\":\"OK\",\"lastReportId\":1}"));
	}

	private ResultActions handleUnknownResult() throws Exception {
		return mockMvc.perform(patch("/api/admin/reports/1").session(adminSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"result\":\"DELETE\",\"lastReportId\":1}"));
	}

	// 로그인한 지 얼마 안 된 정상 관리자 세션 (DB에도 정상)
	private MockHttpSession adminSession() {
		Admin admin = mock(Admin.class);
		when(admin.getAdminStatus()).thenReturn(AdminStatus.ACTIVE);
		when(admin.getAdminRole()).thenReturn(AdminRole.MANAGER);
		when(adminRepository.findById(any())).thenReturn(Optional.of(admin));
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(ADMIN_ID, "관리자", AdminRole.MANAGER, LocalDateTime.now()));
		return session;
	}
}
