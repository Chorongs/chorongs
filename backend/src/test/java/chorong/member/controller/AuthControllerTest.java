package chorong.member.controller;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.member.dto.MemberResponseDTO;
import chorong.member.dto.SignupRequestDTO;
import chorong.member.service.AuthService;

/*
 * AuthController 테스트 (가입 완료, 로그아웃, 내 정보)
 * 가입 완료(로그인 성공) 시 세션 아이디 새로 발급, 실패 시 그대로 (B5) / 입력 검사 (B2) / 로그아웃은 로그인 안 돼 있어도 204
 * Service는 Mockito 가짜
 */
class AuthControllerTest {

    private static final String SIGNUP_URL = "/api/auth/signup";
    private static final String VALID_BODY = "{\"termsAgreed\": true, \"birthYear\": \"1998\", \"birthDay\": \"05-15\"}";

    private AuthService authService;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        authService = mock(AuthService.class);
        mockMvc = MockMvcBuilders.standaloneSetup(new AuthController(authService))
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    // ---------- 가입 완료 POST /api/auth/signup ----------

    @Test
    @DisplayName("가입 완료에 성공하면 세션 아이디가 바뀐다")
    void signupChangesSessionId() throws Exception {
        // Given
        MockHttpSession session = new MockHttpSession();
        String before = session.getId();
        when(authService.signup(any(), any(SignupRequestDTO.class)))
                .thenReturn(new MemberResponseDTO("닉네임", "KAKAO", "1998", "05-15"));

        // When
        signup(session, VALID_BODY);

        // Then
        assertThat(session.getId()).isNotEqualTo(before);
    }

    @Test
    @DisplayName("가입 완료에 실패하면 세션 아이디가 그대로")
    void signupFailKeepsSessionId() throws Exception {
        // Given: 가입 대기 정보가 없거나 10분이 지나 서비스가 SIGNUP_EXPIRED를 던짐
        MockHttpSession session = new MockHttpSession();
        String before = session.getId();
        when(authService.signup(any(), any(SignupRequestDTO.class)))
                .thenThrow(new BusinessException(ErrorCode.SIGNUP_EXPIRED));

        // When
        signup(session, VALID_BODY);

        // Then
        assertThat(session.getId()).isEqualTo(before);
    }

    @Test
    @DisplayName("가입 완료에 성공하면 200")
    void signupOk() throws Exception {
        // Given
        when(authService.signup(any(), any(SignupRequestDTO.class)))
                .thenReturn(new MemberResponseDTO("닉네임", "KAKAO", "1998", "05-15"));

        // When, Then
        signup(new MockHttpSession(), VALID_BODY).andExpect(status().isOk());
    }

    @Test
    @DisplayName("약관에 동의하지 않으면 400")
    void signupTermsNotAgreed() throws Exception {
        // Given
        String body = "{\"termsAgreed\": false}";

        // When, Then
        signup(new MockHttpSession(), body).andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("생일 형식이 틀리면 INVALID_INPUT")
    void signupInvalidBirthDay() throws Exception {
        // Given
        String body = "{\"termsAgreed\": true, \"birthYear\": \"1998\", \"birthDay\": \"13-40\"}";

        // When, Then
        signup(new MockHttpSession(), body).andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }

    @Test
    @DisplayName("입력 오류이면 서비스를 부르지 않는다")
    void signupInvalidDoesNotCallService() throws Exception {
        // Given
        String body = "{\"termsAgreed\": false}";

        // When
        signup(new MockHttpSession(), body);

        // Then
        verifyNoInteractions(authService);
    }

    // ---------- 로그아웃 POST /api/auth/logout ----------

    @Test
    @DisplayName("로그인 안 된 상태로 로그아웃해도 204")
    void logoutWithoutLogin() throws Exception {
        // Given: 세션 없음

        // When, Then
        mockMvc.perform(post("/api/auth/logout")).andExpect(status().isNoContent());
    }

    // ---------- 내 정보 GET /api/auth/me ----------

    @Test
    @DisplayName("내 정보는 지금 세션으로 서비스를 부른다")
    void getMeUsesSession() throws Exception {
        // Given
        MockHttpSession session = new MockHttpSession();

        // When
        mockMvc.perform(get("/api/auth/me").session(session));

        // Then
        verify(authService).getMe(session);
    }

    @Test
    @DisplayName("내 정보 응답 data에 서비스가 돌려준 닉네임이 담긴다")
    void getMeResponse() throws Exception {
        // Given
        MockHttpSession session = new MockHttpSession();
        when(authService.getMe(session)).thenReturn(new MemberResponseDTO("닉네임", "KAKAO", "1998", "05-15"));

        // When, Then
        mockMvc.perform(get("/api/auth/me").session(session))
                .andExpect(jsonPath("$.data.memberNickname").value("닉네임"));
    }

    private ResultActions signup(MockHttpSession session, String body) throws Exception {
        return mockMvc.perform(post(SIGNUP_URL).session(session)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
