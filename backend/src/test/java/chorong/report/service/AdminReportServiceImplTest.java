package chorong.report.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.data.domain.PageImpl;

import chorong.admin.service.AdminProductService;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.member.entity.Member;
import chorong.member.repository.MemberRepository;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import chorong.product.repository.LoanProductRepository;
import chorong.report.dto.AdminReportDetailResponseDTO;
import chorong.report.dto.AdminReportListResponseDTO;
import chorong.report.dto.ReportHandleRequestDTO;
import chorong.report.entity.LoanReport;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportStatus;
import chorong.report.entity.ReportType;
import chorong.report.repository.LoanReportRepository;

/*
 * 신고 상품 처리 (SUE-02): 처리 결과별 상태, 같은 상품 동시 처리 409, 화면에 보인 신고까지만 완료, 상품 열기, 유예 남은 일수
 * DB 대신 Mockito 가짜 Repository를 씀
 */
class AdminReportServiceImplTest {

	private static final Long ADMIN_ID = 9L;
	private static final Long PRODUCT_ID = 1L;
	private static final Long LAST_REPORT_ID = 30L;
	private static final int GRACE_DAYS = 14;

	private LoanReportRepository loanReportRepository;
	private LoanProductRepository loanProductRepository;
	private MemberRepository memberRepository;
	private AdminProductService adminProductService;
	private AdminReportServiceImpl service;

	@BeforeEach
	void setUp() {
		loanReportRepository = mock(LoanReportRepository.class);
		loanProductRepository = mock(LoanProductRepository.class);
		memberRepository = mock(MemberRepository.class);
		adminProductService = mock(AdminProductService.class);
		service = new AdminReportServiceImpl(loanReportRepository, loanProductRepository, memberRepository,
				adminProductService, GRACE_DAYS);
		when(adminProductService.changeStatus(anyLong(), any(), any(), any(), any())).thenReturn(true);
	}

	@Test
	void 정보_수정인데_숨김_유지_여부가_없으면_400() {
		// Given
		ReportHandleRequestDTO request = new ReportHandleRequestDTO(ReportResult.FIX, null, null, LAST_REPORT_ID);

		// When
		BusinessException e = assertThrows(BusinessException.class,
				() -> service.handleReport(ADMIN_ID, PRODUCT_ID, request));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 처리할_미처리_신고가_없으면_409() {
		// Given: 다른 관리자가 먼저 처리해 0건
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(0);

		// When
		BusinessException e = assertThrows(BusinessException.class,
				() -> service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK)));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 바뀐_줄_수가_센_건수보다_적으면_409() {
		// Given: 3건을 셌는데 2건만 바뀜
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(3);
		givenHandled(2);

		// When
		BusinessException e = assertThrows(BusinessException.class,
				() -> service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK)));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 화면에_보인_마지막_신고_번호까지만_완료로_바꾼다() {
		// Given
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(3);
		givenHandled(3);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK));

		// Then
		verify(loanReportRepository).handleReceived(eq(PRODUCT_ID), eq(LAST_REPORT_ID), eq(ReportStatus.RECEIVED),
				eq(ReportStatus.DONE), eq(ReportResult.OK), eq(ADMIN_ID), any(), any());
	}

	@Test
	void 처리는_상품_행을_잠근_뒤_미처리_신고를_센다() {
		// Given
		givenProduct(ProductStatus.ON);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK));

		// Then: 잠금이 먼저라 두 관리자가 동시에 처리해도 뒤 요청은 0건을 세어 409
		InOrder order = inOrder(loanProductRepository, loanReportRepository);
		order.verify(loanProductRepository).findLockedByProductId(PRODUCT_ID);
		order.verify(loanReportRepository).countByProductIdAndReportStatusAndReportIdLessThanEqual(PRODUCT_ID,
				ReportStatus.RECEIVED, LAST_REPORT_ID);
	}

	@Test
	void 숨김_상품을_문제_없음으로_처리하면_다시_보인다() {
		// Given
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON, ADMIN_ID, null);
	}

	@Test
	void 게시_상품을_판매_종료로_처리하면_숨긴다() {
		// Given
		givenProduct(ProductStatus.ON);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.CLOSE));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID, null);
	}

	@Test
	void 문제_없음에_온_숨김_유지는_무시하고_다시_보인다() {
		// Given: 정보 수정이 아닌데 keepHidden true가 옴
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.OK, null, true, LAST_REPORT_ID));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON, ADMIN_ID, null);
	}

	@Test
	void 신고를_완료한_뒤_상품_상태를_못_바꾸면_409() {
		// Given: 신고는 완료됐지만 그사이 상품 상태가 바뀌어 조건부 UPDATE가 0줄
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(1);
		givenHandled(1);
		when(adminProductService.changeStatus(anyLong(), any(), any(), any(), any())).thenReturn(false);

		// When
		BusinessException e = assertThrows(BusinessException.class,
				() -> service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK)));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 정보_수정에_숨김_유지를_끄면_다시_보인다() {
		// Given
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.FIX, null, false, LAST_REPORT_ID));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON, ADMIN_ID, null);
	}

	@Test
	void 숨김_상품을_정보_수정_숨김_유지로_처리하면_상태를_바꾸지_않는다() {
		// Given
		givenProduct(ProductStatus.HIDDEN);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.FIX, null, true, LAST_REPORT_ID));

		// Then
		verify(adminProductService, never()).changeStatus(anyLong(), any(), any(), any(), any());
	}

	@Test
	void 판매_종료_상품은_문제_없음이어도_상태를_바꾸지_않는다() {
		// Given
		givenProduct(ProductStatus.CLOSED);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID, request(ReportResult.OK));

		// Then
		verify(adminProductService, never()).changeStatus(anyLong(), any(), any(), any(), any());
	}

	@Test
	void 처리_메모는_앞뒤_공백을_지우고_이력에도_남긴다() {
		// Given
		givenProduct(ProductStatus.ON);
		givenReceived(1);
		givenHandled(1);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.CLOSE, "  출처 확인  ", null, LAST_REPORT_ID));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID,
				"출처 확인");
	}

	@Test
	void 처리_메모가_100자를_넘으면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.OK, "가".repeat(101), null, LAST_REPORT_ID)));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 처리_메모는_앞뒤_공백_때문에_100자를_넘어도_지운_뒤_100자면_통과() {
		// Given
		givenProduct(ProductStatus.ON);
		givenReceived(1);
		givenHandled(1);
		String memo = "가".repeat(100);

		// When
		service.handleReport(ADMIN_ID, PRODUCT_ID,
				new ReportHandleRequestDTO(ReportResult.CLOSE, " " + memo + " ", null, LAST_REPORT_ID));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID, memo);
	}

	@Test
	void 목록_쪽_번호가_0이면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.getReports("OPEN", 0));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 모르는_칩이면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.getReports("ALL", 1));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 목록_줄의_신고_수는_처리한_신고까지_센다() {
		// Given: 상품 1개에 미처리 1건 + 처리 완료 1건
		givenListReports(LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.RATE_ERROR)
				.reportStatus(ReportStatus.RECEIVED).build(),
				LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.LIMIT_ERROR)
						.reportStatus(ReportStatus.DONE).build());

		// When
		AdminReportListResponseDTO list = service.getReports("OPEN", 1);

		// Then
		assertEquals(2, list.getProducts().get(0).getTotalCount());
	}

	@Test
	void 목록_줄의_사유별_건수도_처리한_신고까지_센다() {
		// Given: 미처리 금리 오류 1건 + 처리 완료 한도 오류 1건
		givenListReports(LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.RATE_ERROR)
				.reportStatus(ReportStatus.RECEIVED).build(),
				LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.LIMIT_ERROR)
						.reportStatus(ReportStatus.DONE).build());

		// When
		AdminReportListResponseDTO list = service.getReports("OPEN", 1);

		// Then
		assertEquals(1, list.getProducts().get(0).getTypeCounts().get(ReportType.LIMIT_ERROR));
	}

	@Test
	void 우선_확인은_처리하지_않은_불법_광고_신고만_본다() {
		// Given: 불법/과장 광고 신고는 이미 처리함
		givenListReports(LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.ILLEGAL_AD)
				.reportStatus(ReportStatus.DONE).build());

		// When
		AdminReportListResponseDTO list = service.getReports("DONE", 1);

		// Then
		assertEquals(false, list.getProducts().get(0).getPriority());
	}

	@Test
	void 신고_목록_CSV는_사유별_건수를_한글로() {
		// Given
		givenListReports(LoanReport.builder().productId(PRODUCT_ID).reportType(ReportType.DISCONTINUED)
				.reportStatus(ReportStatus.RECEIVED).build());

		// When
		String csv = service.exportReports("OPEN");

		// Then
		assertTrue(csv.contains(",1,1,판매 종료 1,"));
	}

	@Test
	void 상품_열기에서_정상_회원은_회원_번호를_보인다() {
		// Given: 신고한 회원 7번이 정상(member_status 1)
		givenDetailReportBy(7L, 1);

		// When
		AdminReportDetailResponseDTO detail = service.getReport(PRODUCT_ID);

		// Then
		assertEquals(7L, detail.getReports().get(0).getMemberId());
	}

	@Test
	void 상품_열기에서_탈퇴_회원은_회원_번호가_null() {
		// Given: 신고한 회원 7번이 탈퇴(member_status 0)
		givenDetailReportBy(7L, 0);

		// When
		AdminReportDetailResponseDTO detail = service.getReport(PRODUCT_ID);

		// Then
		assertNull(detail.getReports().get(0).getMemberId());
	}

	@Test
	void 유예_남은_일수는_올림() {
		// Given: 13일 22시간 전 '문제 없음' → 2시간 남음
		LocalDateTime now = LocalDateTime.of(2026, 11, 25, 12, 0);
		LocalDateTime lastOk = now.minusDays(GRACE_DAYS).plusHours(2);

		// When, Then
		assertEquals(1, service.graceDaysLeft(lastOk, now));
	}

	@Test
	void 유예가_1분도_안_남았어도_유예_중이면_1일() {
		// Given: 30초 남음 (자동 숨김도 아직 유예로 봄)
		LocalDateTime now = LocalDateTime.of(2026, 11, 25, 12, 0);
		LocalDateTime lastOk = now.minusDays(GRACE_DAYS).plusSeconds(30);

		// When, Then
		assertEquals(1, service.graceDaysLeft(lastOk, now));
	}

	@Test
	void 유예가_끝났으면_남은_일수가_null() {
		// Given: 정확히 14일 전 '문제 없음'
		LocalDateTime now = LocalDateTime.of(2026, 11, 25, 12, 0);

		// When, Then
		assertNull(service.graceDaysLeft(now.minusDays(GRACE_DAYS), now));
	}

	private ReportHandleRequestDTO request(ReportResult result) {
		return new ReportHandleRequestDTO(result, null, null, LAST_REPORT_ID);
	}

	// 잠금 조회가 돌려주는 상품
	private void givenProduct(ProductStatus status) {
		LoanProduct product = mock(LoanProduct.class);
		when(product.getProductStatus()).thenReturn(status);
		when(loanProductRepository.findLockedByProductId(PRODUCT_ID)).thenReturn(Optional.of(product));
	}

	// lastReportId까지 센 미처리 건수
	private void givenReceived(long count) {
		when(loanReportRepository.countByProductIdAndReportStatusAndReportIdLessThanEqual(PRODUCT_ID,
				ReportStatus.RECEIVED, LAST_REPORT_ID)).thenReturn(count);
	}

	// 완료로 바뀐 줄 수
	private void givenHandled(int count) {
		when(loanReportRepository.handleReceived(eq(PRODUCT_ID), eq(LAST_REPORT_ID), any(), any(), any(), any(),
				any(), any())).thenReturn(count);
	}

	// 목록 한 쪽에 상품 1개, 그 상품의 신고들
	private void givenListReports(LoanReport... reports) {
		when(loanReportRepository.findReportedProductIds(anyInt(), any(), any(), anyLong(), anyLong(), any()))
				.thenReturn(new PageImpl<>(List.of(PRODUCT_ID)));
		LoanProduct product = mock(LoanProduct.class);
		when(product.getProductId()).thenReturn(PRODUCT_ID);
		when(loanProductRepository.findAllById(List.of(PRODUCT_ID))).thenReturn(List.of(product));
		when(loanReportRepository.findByProductIdIn(List.of(PRODUCT_ID))).thenReturn(List.of(reports));
	}

	// 상품 열기: 미처리 신고 1건, 신고한 회원의 상태 (1 정상, 0 탈퇴)
	private void givenDetailReportBy(Long memberId, int memberStatus) {
		when(loanProductRepository.findById(PRODUCT_ID)).thenReturn(Optional.of(mock(LoanProduct.class)));
		LoanReport report = LoanReport.builder().reportId(1L).productId(PRODUCT_ID).memberId(memberId)
				.reportType(ReportType.RATE_ERROR).reportStatus(ReportStatus.RECEIVED).createdAt(LocalDateTime.now())
				.build();
		when(loanReportRepository.findByProductIdAndReportStatusOrderByReportIdAsc(PRODUCT_ID, ReportStatus.RECEIVED))
				.thenReturn(List.of(report));
		Member member = mock(Member.class);
		when(member.getMemberId()).thenReturn(memberId);
		when(member.getMemberStatus()).thenReturn(memberStatus);
		when(memberRepository.findAllById(any())).thenReturn(List.of(member));
	}
}
