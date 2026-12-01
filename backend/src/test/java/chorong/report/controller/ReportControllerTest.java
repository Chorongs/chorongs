package chorong.report.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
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
		// Given, When, Then
		mockMvc.perform(post("/api/products/1/reports").contentType(MediaType.APPLICATION_JSON)
				.content("{\"reportType\":\"RATE_ERROR\"}"))
				.andExpect(status().isUnauthorized());
		verifyNoInteractions(reportService);
	}

	@Test
	void 모르는_신고_사유면_400() throws Exception {
		// Given
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(7L, "회원", "2000", "01-01"));

		// When, Then
		mockMvc.perform(post("/api/products/1/reports").session(session).contentType(MediaType.APPLICATION_JSON)
				.content("{\"reportType\":\"SPAM\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(reportService);
	}
}
