package chorong.common.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.handler.MappedInterceptor;
import org.springframework.web.util.ServletRequestPathUtils;

import chorong.common.interceptor.AdminInterceptor;
import chorong.common.interceptor.LoginInterceptor;

/*
 * WebConfig 인터셉터 등록 주소 테스트 (로그인 확인, 관리자 확인(B4))
 * LoginInterceptor: /api/me/**, /api/products/{id}/reports
 * AdminInterceptor: /api/admin/** (단 /api/admin/auth/**, /api/admin/join/** 제외)
 * 스프링을 띄우지 않고 실제 WebConfig.addInterceptors가 만든 등록 결과에 주소를 넣어 확인
 */
class WebConfigTest {

	private AdminInterceptor adminInterceptor;
	private List<Object> interceptors;

	@BeforeEach
	void setUp() {
		adminInterceptor = mock(AdminInterceptor.class);
		TestInterceptorRegistry registry = new TestInterceptorRegistry();
		new WebConfig(adminInterceptor).addInterceptors(registry);
		interceptors = registry.registered();
	}

	@Test
	void 인터셉터는_2개_등록() {
		// Given: setUp에서 등록

		// When
		int count = interceptors.size();

		// Then
		assertEquals(2, count);
	}

	// ---------- LoginInterceptor ----------

	@Test
	void 내_기록_주소는_로그인_확인() {
		// Given, When
		boolean matches = loginChecks("GET", "/api/me/likes");

		// Then
		assertTrue(matches);
	}

	@Test
	void 내_정보_주소_자체도_로그인_확인() {
		// Given, When
		boolean matches = loginChecks("PATCH", "/api/me");

		// Then
		assertTrue(matches);
	}

	@Test
	void 신고_주소는_로그인_확인() {
		// Given, When
		boolean matches = loginChecks("POST", "/api/products/10/reports");

		// Then
		assertTrue(matches);
	}

	@Test
	void 상품_상세는_로그인_확인_안_함() {
		// Given, When
		boolean matches = loginChecks("GET", "/api/products/10");

		// Then
		assertFalse(matches);
	}

	@Test
	void 신용_셀프_진단은_로그인_확인_안_함() {
		// Given, When: 비회원도 부를 수 있어야 함
		boolean matches = loginChecks("POST", "/api/diagnosis/credit");

		// Then
		assertFalse(matches);
	}

	@Test
	void 관리자_주소는_로그인_확인_안_함() {
		// Given, When
		boolean matches = loginChecks("GET", "/api/admin/products");

		// Then
		assertFalse(matches);
	}

	// ---------- AdminInterceptor ----------

	@Test
	void 관리자_상품_주소는_관리자_확인() {
		// Given, When
		boolean matches = adminChecks("GET", "/api/admin/products");

		// Then
		assertTrue(matches);
	}

	@Test
	void 승인권자_전용_주소는_관리자_확인() {
		// Given, When
		boolean matches = adminChecks("POST", "/api/admin/admins/2/approve");

		// Then
		assertTrue(matches);
	}

	@Test
	void 관리자_내_계정_주소는_관리자_확인() {
		// Given, When
		boolean matches = adminChecks("GET", "/api/admin/me");

		// Then
		assertTrue(matches);
	}

	@Test
	void 관리자_로그인_주소는_관리자_확인_제외() {
		// Given, When
		boolean matches = adminChecks("POST", "/api/admin/auth");

		// Then
		assertFalse(matches);
	}

	@Test
	void 관리자_토큰_요청_주소는_관리자_확인_제외() {
		// Given, When
		boolean matches = adminChecks("POST", "/api/admin/auth/token");

		// Then
		assertFalse(matches);
	}

	@Test
	void 관리자_가입_신청_주소는_관리자_확인_제외() {
		// Given, When
		boolean matches = adminChecks("POST", "/api/admin/join");

		// Then
		assertFalse(matches);
	}

	@Test
	void 관리자_가입_토큰_주소는_관리자_확인_제외() {
		// Given, When
		boolean matches = adminChecks("POST", "/api/admin/join/token");

		// Then
		assertFalse(matches);
	}

	@Test
	void 회원_주소는_관리자_확인_안_함() {
		// Given, When
		boolean matches = adminChecks("GET", "/api/me/likes");

		// Then
		assertFalse(matches);
	}

	// LoginInterceptor 등록이 이 주소를 확인하는지
	private boolean loginChecks(String method, String uri) {
		return loginMapping().matches(request(method, uri));
	}

	// AdminInterceptor 등록(주입받은 객체)이 이 주소를 확인하는지
	private boolean adminChecks(String method, String uri) {
		return adminMapping().matches(request(method, uri));
	}

	// WebConfig 안에서 new로 만든 LoginInterceptor 등록
	private MappedInterceptor loginMapping() {
		return interceptors.stream()
				.map(MappedInterceptor.class::cast)
				.filter(m -> m.getInterceptor() instanceof LoginInterceptor)
				.findFirst()
				.orElseThrow();
	}

	// setUp에서 넘긴 가짜 AdminInterceptor 등록
	private MappedInterceptor adminMapping() {
		return interceptors.stream()
				.map(MappedInterceptor.class::cast)
				.filter(m -> m.getInterceptor() == adminInterceptor)
				.findFirst()
				.orElseThrow();
	}

	// 주소 비교 전에 Spring이 하는 것처럼 요청 경로를 읽어 둠
	private MockHttpServletRequest request(String method, String uri) {
		MockHttpServletRequest request = new MockHttpServletRequest(method, uri);
		ServletRequestPathUtils.parseAndCache(request);
		return request;
	}

	// 등록 결과(getInterceptors는 protected)를 꺼내 보기 위한 테스트용 하위 클래스
	private static class TestInterceptorRegistry extends InterceptorRegistry {
		List<Object> registered() {
			return getInterceptors();
		}
	}
}
