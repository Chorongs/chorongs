package chorong.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import chorong.admin.dto.ProductStatusRequestDTO;
import chorong.admin.entity.ActionType;
import chorong.admin.entity.ChangeType;
import chorong.admin.entity.ProductSnapshot;
import chorong.admin.entity.ProductUpdateHistory;
import chorong.admin.repository.ProductSnapshotRepository;
import chorong.admin.repository.ProductUpdateHistoryRepository;
import chorong.common.client.FastApiClient;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.common.util.MemoryCache;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import chorong.product.repository.LoanProductRepository;
import chorong.report.entity.ReportStatus;
import chorong.report.repository.LoanReportRepository;

/*
 * 상품 숨기기, 다시 보이기 (ADMIN-11) + 상태 바꿈 기록 changeStatus
 * 변경 기록 before_data는 FastAPI 되돌리기가 읽는 형식 그대로인지 확인
 */
class AdminProductServiceImplTest {

	private static final Long ADMIN_ID = 9L;
	private static final Long PRODUCT_ID = 1L;

	private LoanProductRepository loanProductRepository;
	private ProductUpdateHistoryRepository historyRepository;
	private ProductSnapshotRepository snapshotRepository;
	private LoanReportRepository loanReportRepository;
	private AdminProductServiceImpl service;

	@BeforeEach
	void setUp() {
		loanProductRepository = mock(LoanProductRepository.class);
		historyRepository = mock(ProductUpdateHistoryRepository.class);
		snapshotRepository = mock(ProductSnapshotRepository.class);
		loanReportRepository = mock(LoanReportRepository.class);
		service = new AdminProductServiceImpl(loanProductRepository, historyRepository, snapshotRepository,
				loanReportRepository, new MemoryCache(), mock(FastApiClient.class));
		when(historyRepository.save(any(ProductUpdateHistory.class))).thenAnswer(invocation -> invocation.getArgument(0));
	}

	@Test
	void 판매_종료로_바꾸려고_하면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.CLOSED, null)));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 미처리_신고가_남았는데_다시_보이면_409_UNHANDLED_REPORTS() {
		// Given
		givenProduct(ProductStatus.HIDDEN);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(2L);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.ON, null)));

		// Then
		assertEquals(ErrorCode.UNHANDLED_REPORTS, e.getErrorCode());
	}

	@Test
	void 미처리_신고_없는_상품을_공백뿐인_메모로_숨기면_이유를_적어_달라는_문구() {
		// Given: 처리가 끝난 신고만 있어도 미처리 0건
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(0L);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.HIDDEN, "   ")));

		// Then
		assertEquals(AdminProductServiceImpl.MSG_MEMO_REQUIRED, e.getMessage());
	}

	@Test
	void 미처리_신고_없는_상품도_메모가_있으면_숨긴다() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(0L);
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(1);

		// When
		service.updateProductStatus(ADMIN_ID, PRODUCT_ID,
				new ProductStatusRequestDTO(ProductStatus.HIDDEN, "금리가 출처와 다름"));

		// Then
		verify(loanProductRepository).updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN);
	}

	@Test
	void 숨기는_이유가_100자를_넘으면_400() {
		// Given, When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.HIDDEN, "가".repeat(101))));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, e.getErrorCode());
	}

	@Test
	void 숨기는_이유는_앞뒤_공백_때문에_100자를_넘어도_지운_뒤_100자면_이력에_남긴다() {
		// Given
		givenProduct(ProductStatus.ON);
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(1);
		String memo = "가".repeat(100);

		// When
		service.updateProductStatus(ADMIN_ID, PRODUCT_ID,
				new ProductStatusRequestDTO(ProductStatus.HIDDEN, " " + memo + " "));

		// Then
		assertEquals(memo, savedHistory().getMemo());
	}

	@Test
	void 이미_숨긴_상품을_숨기면_409() {
		// Given: UPDATE는 성공하게 둠 (잠근 상품의 상태 확인에서 먼저 409가 나야 함)
		givenProduct(ProductStatus.HIDDEN);
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(1);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.HIDDEN, "메모")));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 판매_종료_상품은_메모_없이_숨겨도_400이_아니라_409() {
		// Given
		givenProduct(ProductStatus.CLOSED);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.HIDDEN, null)));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 그사이_다른_요청이_상태를_바꿨으면_409() {
		// Given: 잠근 뒤에도 조건부 UPDATE가 0줄
		givenProduct(ProductStatus.ON);
		when(loanReportRepository.countByProductIdAndReportStatus(PRODUCT_ID, ReportStatus.RECEIVED)).thenReturn(1L);
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(0);

		// When
		BusinessException e = assertThrows(BusinessException.class, () -> service.updateProductStatus(ADMIN_ID,
				PRODUCT_ID, new ProductStatusRequestDTO(ProductStatus.HIDDEN, null)));

		// Then
		assertEquals(ErrorCode.CONFLICT, e.getErrorCode());
	}

	@Test
	void 상태가_안_바뀌면_이력을_남기지_않는다() {
		// Given
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(0);

		// When
		service.changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID, null);

		// Then
		verify(historyRepository, never()).save(any());
	}

	@Test
	void 숨기면_이력_종류는_HIDE() {
		// Given
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(1);

		// When
		service.changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID, "메모");

		// Then
		assertEquals(ActionType.HIDE, savedHistory().getActionType());
	}

	@Test
	void 숨김_이력의_바뀐_상품_수는_1() {
		// Given
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN)).thenReturn(1);

		// When
		service.changeStatus(PRODUCT_ID, ProductStatus.ON, ProductStatus.HIDDEN, ADMIN_ID, "메모");

		// Then
		assertEquals(1, savedHistory().getChangedCount());
	}

	@Test
	void 다시_보이면_변경_기록_종류는_SHOW() {
		// Given
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON)).thenReturn(1);

		// When
		service.changeStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON, ADMIN_ID, null);

		// Then
		assertEquals(ChangeType.SHOW, savedSnapshot().getChangeType());
	}

	@Test
	void 변경_기록에는_바뀌기_전_상태_JSON() {
		// Given
		when(loanProductRepository.updateStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON)).thenReturn(1);

		// When
		service.changeStatus(PRODUCT_ID, ProductStatus.HIDDEN, ProductStatus.ON, ADMIN_ID, null);

		// Then
		assertEquals("{\"product_status\":\"HIDDEN\"}", savedSnapshot().getBeforeData());
	}

	// 잠근 상품의 지금 상태
	private void givenProduct(ProductStatus status) {
		LoanProduct product = mock(LoanProduct.class);
		when(product.getProductStatus()).thenReturn(status);
		when(loanProductRepository.findLockedByProductId(PRODUCT_ID)).thenReturn(Optional.of(product));
	}

	private ProductUpdateHistory savedHistory() {
		ArgumentCaptor<ProductUpdateHistory> captor = ArgumentCaptor.forClass(ProductUpdateHistory.class);
		verify(historyRepository).save(captor.capture());
		return captor.getValue();
	}

	private ProductSnapshot savedSnapshot() {
		ArgumentCaptor<ProductSnapshot> captor = ArgumentCaptor.forClass(ProductSnapshot.class);
		verify(snapshotRepository).save(captor.capture());
		return captor.getValue();
	}
}
