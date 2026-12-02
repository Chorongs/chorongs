package chorong.report.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/*
 * 신고 1인 1회 키 테스트: HMAC-SHA256(서버 비밀값, "login_type:social_id") 16진수 64자
 * 같은 소셜 계정이면 같은 키, 계정이나 비밀값이 다르면 다른 키, 소셜 아이디 원문은 남지 않음 (be_report SUE-01)
 * 비밀값은 코드에 두지 않고 환경 변수로 받음 (B12), 여기서는 테스트용 값
 */
class ReportKeyUtilTest {

	private static final String SECRET = "test-report-secret";
	private static final String SOCIAL_ID = "user-kakao-12345";

	private final ReportKeyUtil reportKeyUtil = new ReportKeyUtil(SECRET);

	@Test
	void 같은_계정이면_같은_키() {
		// Given
		String first = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// When
		String second = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// Then
		assertEquals(first, second);
	}

	@Test
	void 소셜_아이디가_다르면_다른_키() {
		// Given
		String first = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// When
		String second = reportKeyUtil.makeKey("KAKAO", "user-kakao-67890");

		// Then
		assertNotEquals(first, second);
	}

	@Test
	void 로그인_종류가_다르면_다른_키() {
		// Given
		String kakao = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// When
		String naver = reportKeyUtil.makeKey("NAVER", SOCIAL_ID);

		// Then
		assertNotEquals(kakao, naver);
	}

	@Test
	void 비밀값이_다르면_다른_키() {
		// Given
		String key = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// When
		String otherSecretKey = new ReportKeyUtil("other-secret").makeKey("KAKAO", SOCIAL_ID);

		// Then
		assertNotEquals(key, otherSecretKey);
	}

	@Test
	void 키는_비밀값으로_만든_HMAC_SHA256_값() {
		// Given: HMAC-SHA256("test-report-secret", "KAKAO:user-kakao-12345")을 Python hmac 모듈로 미리 계산한 값
		String expected = "3e5ce89393602e486f99d1d349ac79523d15612c461a928e6813ba2d847a070d";

		// When
		String key = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// Then
		assertEquals(expected, key);
	}

	@Test
	void 키는_16진수_소문자_64자() {
		// Given, When
		String key = reportKeyUtil.makeKey("KAKAO", SOCIAL_ID);

		// Then
		assertTrue(key.matches("[0-9a-f]{64}"));
	}
}
