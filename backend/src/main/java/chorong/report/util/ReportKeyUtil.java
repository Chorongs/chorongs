package chorong.report.util;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/*
 * 신고 1인 1회 키 (SUE-01, PROD-01 reported가 같이 씀)
 * report_key = HMAC-SHA256(서버 비밀값, "login_type:social_id")를 16진수 64자로
 * 소셜 계정이 같으면 탈퇴 후 다시 가입해도 같은 값이라 같은 상품을 다시 신고할 수 없음
 * 비밀값은 환경변수 REPORT_KEY_SECRET (B12). 바뀌면 기존 신고와 비교가 안 되므로 따로 백업
 */
@Component
public class ReportKeyUtil {

	private static final String ALGORITHM = "HmacSHA256";

	private final SecretKeySpec secretKey;

	public ReportKeyUtil(@Value("${report.key-secret}") String keySecret) {
		this.secretKey = new SecretKeySpec(keySecret.getBytes(StandardCharsets.UTF_8), ALGORITHM);
	}

	/** 신고 키 만들기: 같은 소셜 계정이면 늘 같은 64자 */
	public String makeKey(String loginType, String socialId) {
		try {
			// Mac은 여러 요청이 같이 쓰면 안 되므로 부를 때마다 새로 만듦
			Mac mac = Mac.getInstance(ALGORITHM);
			mac.init(secretKey);
			byte[] hash = mac.doFinal((loginType + ":" + socialId).getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(hash);
		} catch (GeneralSecurityException e) {
			// HmacSHA256은 Java 기본 제공이라 실제로는 나지 않음
			throw new IllegalStateException("신고 키를 만들지 못했습니다.", e);
		}
	}
}
