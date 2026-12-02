package chorong.admin.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import chorong.admin.service.AdminAccountService;
import chorong.admin.service.AdminActivityService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 관리자 계정 관리 주소 공격 요청 테스트 (B4)
 * /api/admin/admins/** 는 DB 역할이 승인권자일 때만, /api/admin/me 는 관리자 세션이면 역할 상관없이
 * WebConfig와 같은 /api/admin/** 경로로 실제 AdminInterceptor를 붙이고, Repository, Service는 Mockito 가짜
 */
class AdminAccountControllerTest {

	private static final Long ADMIN_ID = 3L;
	private static final String ROLE_BODY = "{\"role\": \"MANAGER\"}";

	private AdminAccountService adminAccountService;
	private AdminRepository adminRepository;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminAccountService = mock(AdminAccountService.class);
		adminRepository = mock(AdminRepository.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminAccountController(adminAccountService, mock(AdminActivityService.class)))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---------- 관리자(MANAGER) 역할로 승인권자 전용 주소 → 403 ----------

	@Test
	void 관리자_역할로_관리자_목록을_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(get("/api/admin/admins").session(adminSession(AdminRole.MANAGER)))
				.andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_가입_승인을_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		approveAsManager().andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_가입_승인을_부르면_FORBIDDEN() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		approveAsManager().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 관리자_역할로_가입_승인을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When
		approveAsManager();

		// Then
		verifyNoInteractions(adminAccountService);
	}

	@Test
	void 관리자_역할로_역할_바꾸기를_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(patch("/api/admin/admins/2/role").session(adminSession(AdminRole.MANAGER))
						.contentType(MediaType.APPLICATION_JSON).content(ROLE_BODY))
				.andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_잠금_풀기를_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(post("/api/admin/admins/2/unlock").session(adminSession(AdminRole.MANAGER)))
				.andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_가입_거절을_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(post("/api/admin/admins/2/reject").session(adminSession(AdminRole.MANAGER)))
				.andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할로_해제를_부르면_403() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(delete("/api/admin/admins/2").session(adminSession(AdminRole.MANAGER)))
				.andExpect(status().isForbidden());
	}

	// ---------- 내 계정 /api/admin/me ----------

	@Test
	void 회원_세션으로_관리자_내_계정을_부르면_403() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(10L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(get("/api/admin/me").session(session)).andExpect(status().isForbidden());
	}

	@Test
	void 관리자_역할도_내_계정은_200() throws Exception {
		// Given: 세션 역할은 승인권자, DB 역할은 관리자(MANAGER)

		// When, Then
		mockMvc.perform(get("/api/admin/me").session(adminSession(AdminRole.MANAGER)))
				.andExpect(status().isOk());
	}

	// ---------- 승인권자 ----------

	@Test
	void 승인권자가_잠금_풀기를_부르면_204() throws Exception {
		// Given: 정상 승인권자 세션 (도우미 안에서)

		// When, Then
		mockMvc.perform(post("/api/admin/admins/2/unlock").session(adminSession(AdminRole.APPROVER)))
				.andExpect(status().isNoContent());
	}

	@Test
	void 승인권자가_잠금_풀기를_부르면_주소의_번호로_서비스를_부른다() throws Exception {
		// Given: 정상 승인권자 세션 (도우미 안에서)

		// When
		mockMvc.perform(post("/api/admin/admins/2/unlock").session(adminSession(AdminRole.APPROVER)));

		// Then
		verify(adminAccountService).unlockAdmin(2L);
	}

	@Test
	void 승인권자가_모르는_역할로_역할_바꾸기를_부르면_400() throws Exception {
		// Given: 세션, DB 역할 모두 승인권자 / OWNER는 AdminRole에 없는 값이라 본문 형식 오류
		String body = "{\"role\": \"OWNER\"}";

		// When, Then
		changeRoleAsApprover(body).andExpect(status().isBadRequest());
	}

	@Test
	void 승인권자가_모르는_역할로_역할_바꾸기를_부르면_INVALID_INPUT() throws Exception {
		// Given: 세션, DB 역할 모두 승인권자 / OWNER는 AdminRole에 없는 값이라 본문 형식 오류
		String body = "{\"role\": \"OWNER\"}";

		// When, Then
		changeRoleAsApprover(body).andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	private ResultActions approveAsManager() throws Exception {
		return mockMvc.perform(post("/api/admin/admins/2/approve").session(adminSession(AdminRole.MANAGER))
				.contentType(MediaType.APPLICATION_JSON).content(ROLE_BODY));
	}

	private ResultActions changeRoleAsApprover(String body) throws Exception {
		return mockMvc.perform(patch("/api/admin/admins/2/role").session(adminSession(AdminRole.APPROVER))
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	// 관리자 세션 (세션 역할은 승인권자로 두고, DB 역할로 판단하는지 확인) + DB에도 정상 관리자
	private MockHttpSession adminSession(AdminRole dbRole) {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_ADMIN,
				new LoginAdminDTO(ADMIN_ID, "관리자", AdminRole.APPROVER, LocalDateTime.now()));
		when(adminRepository.findById(ADMIN_ID)).thenReturn(Optional.of(Admin.builder().adminId(ADMIN_ID)
				.adminRole(dbRole).adminStatus(AdminStatus.ACTIVE).build()));
		return session;
	}
}
