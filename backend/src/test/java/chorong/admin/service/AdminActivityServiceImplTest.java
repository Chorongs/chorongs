package chorong.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import chorong.admin.dto.AdminActivityResponseDTO;
import chorong.admin.entity.Admin;
import chorong.admin.repository.AdminRepository;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.product.repository.LoanProductRepository;

/*
 * 관리자 활동 기록: 모르는 종류 400, 조회 줄(오라클 값) → 응답, CSV 글
 * DB 대신 Mockito 가짜 Repository를 씀
 */
class AdminActivityServiceImplTest {

	private static final LocalDateTime ACTED_AT = LocalDateTime.of(2026, 11, 27, 10, 30);

	private AdminRepository adminRepository;
	private AdminActivityServiceImpl service;

	@BeforeEach
	void setUp() {
		adminRepository = mock(AdminRepository.class);
		LoanProductRepository loanProductRepository = mock(LoanProductRepository.class);
		service = new AdminActivityServiceImpl(adminRepository, loanProductRepository);
		when(loanProductRepository.findAllById(any())).thenReturn(List.of());
	}

	@Test
	void 모르는_활동_종류는_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.getActivities("LOGIN", 1));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void CSV도_모르는_활동_종류는_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.exportActivities("LOGIN"));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 쪽_번호가_0이면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.getActivities(null, 0));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 탈퇴한_관리자가_승인한_기록은_이름이_null() {
		// Given: 탈퇴한 관리자 2번이 관리자 5번을 승인 (탈퇴하면 행은 남고 이름만 비어 있음)
		givenRows(row("APPROVE", null, "MANAGER", 5L));
		when(adminRepository.findAllById(any())).thenReturn(List.of(
				Admin.builder().adminId(2L).adminName(null).build(),
				Admin.builder().adminId(5L).adminName("새관리자").build()));

		// When
		AdminActivityResponseDTO activity = service.getActivities(null, 1).getList().get(0);

		// Then
		assertNull(activity.getAdminName());
	}

	@Test
	void 오라클_DATE를_시각으로() {
		// Given
		givenRows(row("PUBLISH", 21L, null, null));
		when(adminRepository.findAllById(any())).thenReturn(List.of());

		// When
		AdminActivityResponseDTO activity = service.getActivities("PUBLISH", 1).getList().get(0);

		// Then
		assertEquals(ACTED_AT, activity.getActedAt());
	}

	@Test
	void CSV는_종류와_결과를_한글로() {
		// Given: 관리자 2번 '승인한사람'이 5번 '새관리자'를 승인권자로 승인
		givenRows(row("APPROVE", null, "APPROVER", 5L));
		when(adminRepository.findAllById(any())).thenReturn(List.of(
				Admin.builder().adminId(2L).adminName("승인한사람").build(),
				Admin.builder().adminId(5L).adminName("새관리자").build()));

		// When
		String csv = service.exportActivities(null);

		// Then
		assertTrue(csv.contains("2026-11-27 10:30,승인한사람,가입 승인,새관리자,승인권자,1,"));
	}

	private void givenRows(Object[] row) {
		List<Object[]> rows = List.<Object[]>of(row);
		when(adminRepository.findActivities(any(), anyLong(), anyInt())).thenReturn(rows);
		when(adminRepository.countActivities(any())).thenReturn(1L);
	}

	// 조회 줄 1개 (칸 순서는 AdminRepository.ACTIVITY_UNION, 숫자는 오라클처럼 BigDecimal): 처리한 사람은 2번
	private static Object[] row(String type, Long historyId, String resultCode, Long targetAdminId) {
		return new Object[] { Timestamp.valueOf(ACTED_AT), BigDecimal.valueOf(2), type,
				historyId == null ? null : BigDecimal.valueOf(historyId), null, resultCode, BigDecimal.ONE,
				targetAdminId == null ? null : BigDecimal.valueOf(targetAdminId), null };
	}
}
