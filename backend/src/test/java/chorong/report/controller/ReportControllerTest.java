package chorong.report.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.interceptor.LoginInterceptor;
import chorong.common.util.RequestLimiter;
import chorong.common.util.SessionConst;
import chorong.report.service.ReportService;

/*
 * 상품 신고 (SUE-01) 로그인, 입력 검사 공격 요청 테스트 (B3, B2)
 * 스프링 전체를 띄우지 않고 Controller + 오류 처리 + 로그인 확인만 연결 (DB 없음)
 */
class ReportControllerTest {

	private ReportService reportService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		reportService = mock(ReportService.class);
		mockMvc = MockMvcBuilders.standaloneSetup(new ReportController(reportService, new RequestLimiter()))
				.setControllerAdvice(new GlobalExceptionHandler())
				.addMappedInterceptors(new String[] { "/api/products/*/reports" }, new LoginInterceptor())
				.build();
	}

	@Test
	void 세션_없이_신고하면_401() throws Exception {
		// Given: 세션 없음

		// When, Then
		reportWithoutSession().andExpect(status().isUnauthorized());
	}

	@Test
	void 세션_없이_신고하면_LOGIN_REQUIRED() throws Exception {
		// Given: 세션 없음

		// When, Then
		reportWithoutSession().andExpect(jsonPath("$.code").value("LOGIN_REQUIRED"));
	}

	@Test
	void 세션_없이_신고해도_서비스를_부르지_않는다() throws Exception {
		// Given: 세션 없음

		// When
		reportWithoutSession();

		// Then
		verifyNoInteractions(reportService);
	}

	@Test
	void 모르는_신고_사유면_400() throws Exception {
		// Given: 회원 세션, 사유 SPAM (도우미 안에서)

		// When, Then
		reportUnknownType().andExpect(status().isBadRequest());
	}

	@Test
	void 모르는_신고_사유면_INVALID_INPUT() throws Exception {
		// Given: 회원 세션, 사유 SPAM (도우미 안에서)

		// When, Then
		reportUnknownType().andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 모르는_신고_사유면_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션, 사유 SPAM (도우미 안에서)

		// When
		reportUnknownType();

		// Then
		verifyNoInteractions(reportService);
	}

	@Test
	void 신고_사유가_없으면_400() throws Exception {
		// Given: 회원 세션, 사유 없는 본문 (도우미 안에서)

		// When, Then
		reportWithBody("{}").andExpect(status().isBadRequest());
	}

	@Test
	void 신고_사유가_없으면_INVALID_INPUT() throws Exception {
		// Given: 회원 세션, 사유 없는 본문 (도우미 안에서)

		// When, Then
		reportWithBody("{}").andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 신고_사유가_없으면_서비스를_부르지_않는다() throws Exception {
		// Given: 회원 세션, 사유 없는 본문 (도우미 안에서)

		// When
		reportWithBody("{}");

		// Then
		verifyNoInteractions(reportService);
	}

	@Test
	void 본문에_다른_회원_번호를_넣어도_세션_회원_번호로_저장() throws Exception {
		// Given: 세션 회원 7, 본문에 memberId 99 (도우미 안에서)

		// When
		reportWithBody("{\"reportType\":\"RATE_ERROR\",\"memberId\":99}");

		// Then
		verify(reportService).saveReport(eq(7L), eq(1L), any());
	}

	private ResultActions reportWithoutSession() throws Exception {
		return mockMvc.perform(post("/api/products/1/reports").contentType(MediaType.APPLICATION_JSON)
				.content("{\"reportType\":\"RATE_ERROR\"}"));
	}

	private ResultActions reportUnknownType() throws Exception {
		return reportWithBody("{\"reportType\":\"SPAM\"}");
	}

	// 회원 세션으로 신고 본문 보내기
	private ResultActions reportWithBody(String body) throws Exception {
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(7L, "회원", "2000", "01-01"));
		return mockMvc.perform(post("/api/products/1/reports").session(session).contentType(MediaType.APPLICATION_JSON)
				.content(body));
	}
}
