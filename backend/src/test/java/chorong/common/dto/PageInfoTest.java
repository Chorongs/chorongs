package chorong.common.dto;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;

/*
 * 요청 쪽 번호 확인 (B2): 1부터, 앞 쪽들의 줄 수가 int 범위 안
 */
class PageInfoTest {

	// 20건씩이면 (page - 1) * 20 <= 2,147,483,647 인 가장 큰 쪽
	private static final int LAST_ALLOWED_PAGE = Integer.MAX_VALUE / 20 + 1;

	@Test
	void 첫_쪽은_통과() {
		// Given, When, Then
		assertDoesNotThrow(() -> PageInfo.checkPage(1, 20));
	}

	@Test
	void 쪽_번호가_0이면_400() {
		// Given, When
		BusinessException exception = assertThrows(BusinessException.class, () -> PageInfo.checkPage(0, 20));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}

	@Test
	void 앞_쪽들의_줄_수가_int_안이면_통과() {
		// Given, When, Then
		assertDoesNotThrow(() -> PageInfo.checkPage(LAST_ALLOWED_PAGE, 20));
	}

	@Test
	void 앞_쪽들의_줄_수가_int를_넘으면_400() {
		// Given, When
		BusinessException exception = assertThrows(BusinessException.class,
				() -> PageInfo.checkPage(LAST_ALLOWED_PAGE + 1, 20));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}
}
