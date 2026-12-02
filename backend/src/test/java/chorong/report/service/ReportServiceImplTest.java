package chorong.report.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.springframework.dao.DataIntegrityViolationException;

import chorong.admin.service.AdminProductService;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.member.entity.Member;
import chorong.member.repository.MemberRepository;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import chorong.product.repository.LoanProductRepository;
import chorong.report.dto.ReportRequestDTO;
import chorong.report.entity.LoanReport;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportStatus;
import chorong.report.entity.ReportType;
import chorong.report.repository.LoanReportRepository;
import chorong.report.util.ReportKeyUtil;

/*
 * 상품 신고 (SUE-01): 입력 검사, 상품 상태, 1인 1회, 자동 숨김과 유예
 * DB 대신 Mockito 가짜 Repository를 씀
 */
class ReportServiceImplTest {

	private static final Long MEMBER_ID = 7L;
	private static final Long WITHDRAWN_MEMBER_ID = 8L;
	private static final Long PRODUCT_ID = 1L;
	private static final int GRACE_DAYS = 14;
	private static final String SECRET = "test-secret";

	private LoanProductRepository loanProductRepository;
	private LoanReportRepository loanReportRepository;
	private MemberRepository memberRepository;
	private AdminProductService adminProductService;
	private ReportServiceImpl service;

	@BeforeEach
	void setUp() {
		loanProductRepository = mock(LoanProductRepository.class);
		loanReportRepository = mock(LoanReportRepository.class);
		memberRepository = mock(MemberRepository.class);
		adminProductService = mock(AdminProductService.class);
		service = new ReportServiceImpl(loanProductRepository, loanReportRepository, memberRepository,
				adminProductService, new ReportKeyUtil(SECRET), GRACE_DAYS);
		givenMember(MEMBER_ID, 1);
	}

	@Test
	void 기타인데_내용이_공백뿐이면_400() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		BusinessException e = assertThrows(BusinessException.class,
				() -> service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.ETC, "   ")));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 기타인데_내용이_공백뿐이면_저장하지_않는다() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		assertThrows(BusinessException.class,
				() -> service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.ETC, "   ")));

		// Then
		verify(loanReportRepository, never()).save(any());
	}

	@Test
	void 기타_내용은_앞뒤_공백을_지우고_저장() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.ETC, "  금리가 달라요  "));

		// Then
		assertEquals("금리가 달라요", savedReport().getContent());
	}

	@Test
	void 기타_내용이_100자를_넘으면_400() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.ETC, "가".repeat(101))));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 기타_내용은_앞뒤_공백_때문에_100자를_넘어도_지운_뒤_100자면_저장() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.ETC, " " + "가".repeat(100) + " "));

		// Then
		assertEquals(100, savedReport().getContent().length());
	}

	@Test
	void 기타가_아니면_내용을_저장하지_않는다() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, "보낸 글"));

		// Then
		assertNull(savedReport().getContent());
	}

	@Test
	void 없는_상품이면_404() {
		// Given
		when(loanProductRepository.findLockedByProductId(PRODUCT_ID)).thenReturn(Optional.empty());

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		assertEquals(ErrorCode.NOT_FOUND, e.getErrorCode());
	}

	@Test
	void 게시_상품이_아니면_409_NOT_REPORTABLE() {
		// Given
		givenProduct(ProductStatus.HIDDEN);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		assertEquals(ErrorCode.NOT_REPORTABLE, e.getErrorCode());
	}

	@Test
	void 같은_사람이_이미_신고했으면_409_ALREADY_REPORTED() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.existsByReportKeyAndProductId(any(), any())).thenReturn(true);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		assertEquals(ErrorCode.ALREADY_REPORTED, e.getErrorCode());
	}

	@Test
	void 같은_사람이_이미_신고했으면_저장하지_않는다() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.existsByReportKeyAndProductId(any(), any())).thenReturn(true);

		// When
		assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		verify(loanReportRepository, never()).save(any());
	}

	@Test
	void 동시에_같은_신고가_저장되어_DB_중복에_걸리면_409_ALREADY_REPORTED() {
		// Given: 확인할 때는 없었는데 저장할 때 unique(report_key, product_id)에 걸림
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.save(any())).thenThrow(new DataIntegrityViolationException("uq_report_once"));

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(MEMBER_ID, PRODUCT_ID,
				new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		assertEquals(ErrorCode.ALREADY_REPORTED, e.getErrorCode());
	}

	@Test
	void 탈퇴한_회원이면_401() {
		// Given
		givenProduct(ProductStatus.ON);
		givenMember(WITHDRAWN_MEMBER_ID, 0);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.saveReport(WITHDRAWN_MEMBER_ID,
				PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null)));

		// Then
		assertEquals(ErrorCode.LOGIN_REQUIRED, e.getErrorCode());
	}

	@Test
	void 신고는_상품_행을_잠근_뒤_이미_신고했는지_확인() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then: 잠금이 먼저라 같은 사람이 동시에 두 번 보내도 뒤 요청은 이미 신고한 것으로 막힘
		InOrder order = inOrder(loanProductRepository, loanReportRepository);
		order.verify(loanProductRepository).findLockedByProductId(PRODUCT_ID);
		order.verify(loanReportRepository).existsByReportKeyAndProductId(any(), eq(PRODUCT_ID));
	}

	@Test
	void 신고는_접수_상태로_저장() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		assertEquals(ReportStatus.RECEIVED, savedReport().getReportStatus());
	}

	@Test
	void 신고_키는_64자() {
		// Given
		givenProduct(ProductStatus.ON);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		assertEquals(64, savedReport().getReportKey().length());
	}

	@Test
	void 미처리_신고가_5건이_되면_자동_숨김() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(5L);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, null,
				ReportServiceImpl.AUTO_HIDE_MEMO);
	}

	@Test
	void 미처리_신고가_4건이면_숨기지_않는다() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(4L);

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		verify(adminProductService, never()).changeStatus(anyLong(), any(), any(), any(), any());
	}

	@Test
	void 문제_없음_처리_뒤_14일_안이면_5건이어도_숨기지_않는다() {
		// Given: 13일 전에 '문제 없음' 처리
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(5L);
		when(loanReportRepository.findLastHandledAt(PRODUCT_ID, ReportResult.OK))
				.thenReturn(LocalDateTime.now().minusDays(GRACE_DAYS - 1));

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		verify(adminProductService, never()).changeStatus(anyLong(), any(), any(), any(), any());
	}

	@Test
	void 유예가_끝나면_5건일_때_숨김() {
		// Given: 15일 전에 '문제 없음' 처리
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(5L);
		when(loanReportRepository.findLastHandledAt(PRODUCT_ID, ReportResult.OK))
				.thenReturn(LocalDateTime.now().minusDays(GRACE_DAYS + 1));

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		verify(adminProductService).changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, null,
				ReportServiceImpl.AUTO_HIDE_MEMO);
	}

	@Test
	void 비회원은_신고_여부가_false() {
		// Given, When, Then
		assertFalse(service.isReported(null, PRODUCT_ID));
	}

	@Test
	void 신고한_회원은_신고_여부가_true() {
		// Given
		when(loanReportRepository.existsByReportKeyAndProductId(any(), any())).thenReturn(true);

		// When, Then
		assertTrue(service.isReported(MEMBER_ID, PRODUCT_ID));
	}

	@Test
	void 신고_여부는_내_소셜_계정으로_만든_신고_키로_확인() {
		// Given
		String myKey = myReportKey();

		// When
		service.isReported(MEMBER_ID, PRODUCT_ID);

		// Then
		verify(loanReportRepository).existsByReportKeyAndProductId(myKey, PRODUCT_ID);
	}

	@Test
	void 신고할_때_내_소셜_계정으로_만든_신고_키로_중복_확인() {
		// Given
		givenProduct(ProductStatus.ON);
		String myKey = myReportKey();

		// When
		service.saveReport(MEMBER_ID, PRODUCT_ID, new ReportRequestDTO(ReportType.RATE_ERROR, null));

		// Then
		verify(loanReportRepository).existsByReportKeyAndProductId(myKey, PRODUCT_ID);
	}

	// 회원(KAKAO, 12345)의 신고 키: 서비스와 같은 비밀값으로 실제 ReportKeyUtil이 만든 값
	private static String myReportKey() {
		return new ReportKeyUtil(SECRET).makeKey("KAKAO", "12345");
	}

	// 상품 가짜 객체 (잠금 조회가 돌려줌)
	private void givenProduct(ProductStatus status) {
		LoanProduct product = mock(LoanProduct.class);
		when(product.getProductStatus()).thenReturn(status);
		when(loanProductRepository.findLockedByProductId(PRODUCT_ID)).thenReturn(Optional.of(product));
	}

	// 회원 가짜 객체: memberStatus 1 정상, 0 탈퇴
	private void givenMember(Long memberId, int memberStatus) {
		Member member = mock(Member.class);
		when(member.getMemberStatus()).thenReturn(memberStatus);
		when(member.getLoginType()).thenReturn("KAKAO");
		when(member.getSocialId()).thenReturn("12345");
		when(memberRepository.findById(memberId)).thenReturn(Optional.of(member));
	}

	private LoanReport savedReport() {
		ArgumentCaptor<LoanReport> captor = ArgumentCaptor.forClass(LoanReport.class);
		verify(loanReportRepository).save(captor.capture());
		return captor.getValue();
	}
}
