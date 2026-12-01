package chorong.admin.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import chorong.admin.service.AdminTermRequestService;
import chorong.common.dto.LoginAdminDTO;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.AdminInterceptor;
import chorong.common.util.SessionConst;

/*
 * 용어 추가 요청 주소 공격 요청 테스트 (B4, B2): 관리자 세션 없이 401, 회원 세션 403, 지울 번호가 없으면 400
 * WebConfig와 같은 경로로 AdminInterceptor를 붙이고, Service는 Mockito 가짜
 */
class AdminTermRequestControllerTest {

	private AdminRepository adminRepository;
	private AdminTermRequestService adminTermRequestService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		adminTermRequestService = mock(AdminTermRequestService.class);
		mockMvc = MockMvcBuilders
				.standaloneSetup(new AdminTermRequestController(adminTermRequestService))
				.addMappedInterceptors(new String[] { "/api/admin/**" }, new AdminInterceptor(adminRepository))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void 세션_없이_용어_요청_목록을_부르면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_용어_요청_목록을_부르면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		listWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_용어_요청_목록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		listWithoutSession();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	@Test
	void 세션_없이_용어_요청을_지우면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		deleteWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_용어_요청을_지우면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		deleteWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_용어_요청을_지워도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		deleteWithoutSession();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	@Test
	void 회원_세션으로_용어_요청_목록을_부르면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		listAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_용어_요청_목록을_부르면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		listAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_용어_요청_목록을_불러도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		listAsMember();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	@Test
	void 회원_세션으로_용어_요청을_지우면_403() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		deleteAsMember().andExpect(status().isForbidden());
	}

	@Test
	void 회원_세션으로_용어_요청을_지우면_FORBIDDEN() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When, Then
		deleteAsMember().andExpect(jsonPath("$.code").value("FORBIDDEN"));
	}

	@Test
	void 회원_세션으로_용어_요청을_지워도_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션 (도우미 안에서)

		// When
		deleteAsMember();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	@Test
	void 지울_번호가_없으면_400() throws Exception {
		// Given: 관리자 세션, requestIds 빈 목록 (도우미 안에서)

		// When, Then
		deleteEmpty().andExpect(status().isBadRequest());
	}

	@Test
	void 지울_번호가_없으면_INVALID_INPUT() throws Exception {
		// Given: 관리자 세션, requestIds 빈 목록 (도우미 안에서)

		// When, Then
		deleteEmpty().andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 지울_번호가_없으면_서비스를_부르지_않는다() throws Exception {
		// Given: 관리자 세션, requestIds 빈 목록 (도우미 안에서)

		// When
		deleteEmpty();

		// Then
		verifyNoInteractions(adminTermRequestService);
	}

	private ResultActions listWithoutSession() throws Exception {
		return mockMvc.perform(get("/api/admin/term-requests"));
	}

	private ResultActions deleteWithoutSession() throws Exception {
		return mockMvc.perform(delete("/api/admin/term-requests")
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"requestIds\":[1]}"));
	}

	private ResultActions listAsMember() throws Exception {
		return mockMvc.perform(get("/api/admin/term-requests").session(memberSession()));
	}

	private ResultActions deleteAsMember() throws Exception {
		return mockMvc.perform(delete("/api/admin/term-requests").session(memberSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"requestIds\":[1]}"));
	}

	private ResultActions deleteEmpty() throws Exception {
		return mockMvc.perform(delete("/api/admin/term-requests").session(adminSession())
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"requestIds\":[]}"));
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
