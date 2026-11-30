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
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.admin.controller.AdminProductController;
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
import chorong.report.service.AdminReportService;
import chorong.report.service.AdminReportServiceImpl;

/*
 * 신고 상품 관리 (SUE-02), 숨기기 (ADMIN-11) 주소 공격 요청 테스트 (B4, B2)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜 (모르는 칩은 실제 AdminReportServiceImpl로)
 */
class AdminReportControllerTest {

	private static final Long ADMIN_ID = 1L;

	private AdminRepository adminRepository;
	private AdminReportService adminReportService;
	private AdminProductService adminProductService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		adminReportService = mock(AdminReportService.class);
		adminProductService = mock(AdminProductService.class);
		mockMvc = buildMockMvc(adminReportService);
	}

	@Test
	void 세션_없이_신고_목록을_부르면_401() throws Exception {
		// Given, When, Then
		mockMvc.perform(get("/api/admin/reports"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
		verifyNoInteractions(adminReportService);
	}

	@Test
	void 회원_세션으로_신고_처리를_부르면_403() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(patch("/api/admin/reports/1").session(session).contentType(MediaType.APPLICATION_JSON)
				.content("{\"result\":\"OK\",\"lastReportId\":1}"))
				.andExpect(status().isForbidden());
		verifyNoInteractions(adminReportService);
	}

	@Test
	void 회원_세션으로_숨기기를_부르면_403() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(patch("/api/admin/products/1/status").session(session).contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"HIDDEN\",\"memo\":\"이상함\"}"))
				.andExpect(status().isForbidden());
		verifyNoInteractions(adminProductService);
	}

	@Test
	void 모르는_칩이면_400() throws Exception {
		// Given: 칩 검사는 실제 Service가 함 (조회 전에 거절)
		AdminReportServiceImpl realService = new AdminReportServiceImpl(null, null, null, adminProductService, 14);
		MockMvc realMockMvc = buildMockMvc(realService);

		// When, Then
		realMockMvc.perform(get("/api/admin/reports").param("filter", "ALL").session(adminSession()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 모르는_처리_결과면_400() throws Exception {
		// Given, When, Then
		mockMvc.perform(patch("/api/admin/reports/1").session(adminSession()).contentType(MediaType.APPLICATION_JSON)
				.content("{\"result\":\"DELETE\",\"lastReportId\":1}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(adminReportService);
	}

	@Test
	void 모르는_상태_값이면_400() throws Exception {
		// Given, When, Then
		mockMvc.perform(patch("/api/admin/products/1/status").session(adminSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"status\":\"DELETED\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(adminProductService);
	}

	private MockMvc buildMockMvc(AdminReportService reportService) {
		return MockMvcBuilders
				.standaloneSetup(new AdminReportController(reportService), new AdminProductController(adminProductService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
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
