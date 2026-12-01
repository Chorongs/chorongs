package chorong.admin.controller;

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
import chorong.admin.service.AdminAccountService;
import chorong.admin.service.AdminActivityService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 관리자 활동 기록 주소 공격 요청 테스트 (B4): 승인권자만 (/api/admin/admins/** 아래)
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminActivityControllerTest {

	private AdminActivityService adminActivityService;
	private AdminRepository adminRepository;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminActivityService = mock(AdminActivityService.class);
		adminRepository = mock(AdminRepository.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminAccountController(mock(AdminAccountService.class), adminActivityService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_활동_기록을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		activitiesWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_활동_기록을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		activitiesWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_활동_기록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		activitiesWithoutSession();

		// Then
		verifyNoInteractions(adminActivityService);
	}

	@Test
	void 관리자_역할로_활동_기록_CSV를_부르면_403() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When, Then
		exportAsManager().andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_활동_기록_CSV를_부르면_FORBIDDEN() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When, Then
		exportAsManager().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 관리자_역할로_활동_기록_CSV를_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When
		exportAsManager();

		// Then
		verifyNoInteractions(adminActivityService);
	}

	@Test
	void 관리자_역할로_활동_기록_목록을_부르면_403() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When, Then
		activitiesAsManager().andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_활동_기록_목록을_부르면_FORBIDDEN() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When, Then
		activitiesAsManager().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 관리자_역할로_활동_기록_목록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 정상 관리자(MANAGER) 세션 (도우미 안에서)

		// When
		activitiesAsManager();

		// Then
		verifyNoInteractions(adminActivityService);
	}

	@Test
	void 회원_세션으로_활동_기록을_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		activitiesAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_활동_기록을_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		activitiesAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_활동_기록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		activitiesAsMember();

		// Then
		verifyNoInteractions(adminActivityService);
	}

	private ResultActions activitiesWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/admins/activities"));
	}

	// 정상 관리자(MANAGER, DB에도 정상) 세션으로 활동 기록 CSV 요청 (승인권자만 됨)
	private ResultActions exportAsManager() throws Exception {
		return mockMvc.perform(get("/api/admin/admins/activities/export").session(managerSession()));
	}

	private ResultActions activitiesAsManager() throws Exception {
		return mockMvc.perform(get("/api/admin/admins/activities").session(managerSession()));
	}

	private ResultActions activitiesAsMember() throws Exception {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return mockMvc.perform(get("/api/admin/admins/activities").session(session));
	}

	private MockHttpSession managerSession() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(3L, "관리자", AdminRole.MANAGER, LocalDateTime.now()));
		when(adminRepository.findById(3L)).thenReturn(Optional.of(Admin.builder().adminId(3L)
				.adminRole(AdminRole.MANAGER).adminStatus(AdminStatus.ACTIVE).build()));
		return session;
	}
}
