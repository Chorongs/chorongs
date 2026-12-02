package chorong.admin.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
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

import chorong.admin.dto.AutoClosedHandleRequestDTO;
import chorong.admin.entity.Admin;
import chorong.admin.entity.AdminRole;
import chorong.admin.entity.AdminStatus;
import chorong.admin.repository.AdminRepository;
import chorong.admin.service.AdminAutoClosedService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 자동 판매 종료 확인 주소 공격 요청 테스트 (B4): 관리자 세션만 (역할 상관없음)
 * WebConfig와 같은 /api/admin/** 경로로 실제 AdminInterceptor를 붙이고, Repository, Service는 Mockito 가짜
 */
class AdminAutoClosedControllerTest {

	private static final Long ADMIN_ID = 3L;
	private static final String URL = "/api/admin/auto-closed";
	private static final String HANDLE_BODY = "{\"productIds\": [10, 20], \"action\": \"KEEP\"}";

	private AdminAutoClosedService adminAutoClosedService;
	private AdminRepository adminRepository;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminAutoClosedService = mock(AdminAutoClosedService.class);
		adminRepository = mock(AdminRepository.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminAutoClosedController(adminAutoClosedService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---------- 세션 없음 401 ----------

	@Test
	void 세션_없이_목록을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		mockMvc.perform(get(URL)).andExpect(status().isUnauthorized());
	}

	// ---------- 회원 세션 403 ----------

	@Test
	void 회원_세션으로_목록을_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		mockMvc.perform(get(URL).session(memberSession())).andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_확인_처리를_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		handle(memberSession()).andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_불러도_서비스를_부르지_않는다() throws Exception {
		// Given
		MockHttpSession session = memberSession();

		// When: 세션을 읽지 않는 목록 주소라 인터셉터가 막아야만 서비스를 부르지 않음
		mockMvc.perform(get(URL).session(session));

		// Then
		verifyNoInteractions(adminAutoClosedService);
	}

	// ---------- 관리자 ----------

	@Test
	void 관리자가_목록을_부르면_200() throws Exception {
		// Given: 정상 관리자 세션 (도우미 안에서)

		// When, Then
		mockMvc.perform(get(URL).session(adminSession())).andExpect(status().isOk());
	}

	@Test
	void 관리자가_확인_처리를_부르면_204() throws Exception {
		// Given: 정상 관리자 세션 (도우미 안에서)

		// When, Then
		handle(adminSession()).andExpect(status().isNoContent());
	}

	@Test
	void 확인_처리는_세션의_관리자_번호를_서비스에_넘긴다() throws Exception {
		// Given: 정상 관리자 세션 (도우미 안에서)

		// When
		handle(adminSession());

		// Then
		verify(adminAutoClosedService).handleAutoClosed(eq(ADMIN_ID), any(AutoClosedHandleRequestDTO.class));
	}

	// 확인 처리 PATCH
	private ResultActions handle(MockHttpSession session) throws Exception {
		return mockMvc.perform(patch(URL).session(session).contentType(MediaType.APPLICATION_JSON).content(HANDLE_BODY));
	}

	private MockHttpSession memberSession() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));
		return session;
	}

	// 정상 관리자(MANAGER, DB에도 정상) 세션
	private MockHttpSession adminSession() {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(ADMIN_ID, "관리자", AdminRole.MANAGER, LocalDateTime.now()));
		when(adminRepository.findById(ADMIN_ID)).thenReturn(Optional.of(Admin.builder().adminId(ADMIN_ID)
				.adminRole(AdminRole.MANAGER).adminStatus(AdminStatus.ACTIVE).build()));
		return session;
	}
}
