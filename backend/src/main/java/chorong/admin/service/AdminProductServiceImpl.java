package chorong.admin.service;

import java.time.LocalDateTime;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
import lombok.RequiredArgsConstructor;

/*
 * 상품 상태만 바꾸는 일 (숨기기, 다시 보이기): 변경 기록 before_data는 {"product_status": 바뀌기 전 값}만
 * (FastAPI 되돌리기가 그대로 읽는 형식, 자동 판매 종료와 같은 statusJson)
 * + 상품 전체 값 보기 (숨김 상품 포함, FastAPI가 읽어 줌)
 */
@Service
@RequiredArgsConstructor
public class AdminProductServiceImpl implements AdminProductService {

	static final String MSG_UNHANDLED_REPORTS = "미처리 신고를 먼저 처리해 주세요";
	static final String MSG_MEMO_REQUIRED = "숨기는 이유를 적어 주세요.";

	private final LoanProductRepository loanProductRepository;
	private final ProductUpdateHistoryRepository productUpdateHistoryRepository;
	private final ProductSnapshotRepository productSnapshotRepository;
	private final LoanReportRepository loanReportRepository;
	private final MemoryCache memoryCache;
	private final FastApiClient fastApiClient;

	@Override
	public Map<String, Object> getProduct(Long productId) {
		return fastApiClient.getProduct(productId);
	}

	@Override
	@Transactional
	public void updateProductStatus(Long adminId, Long productId, ProductStatusRequestDTO request) {
		// 상태 값은 HIDDEN, ON만 (B2)
		ProductStatus to = request.getStatus();
		if (to != ProductStatus.HIDDEN && to != ProductStatus.ON) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		String memo = request.getMemo() == null || request.getMemo().isBlank() ? null : request.getMemo().strip();

		// 1. 상품 행 잠금: 같은 상품의 신고 저장, 신고 처리와 한 건씩 (없으면 404)
		LoanProduct product = loanProductRepository.findLockedByProductId(productId)
				.orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));

		// 이미 그 상태이거나 판매 종료(CLOSED) 상품이면 409 (메모 확인보다 먼저: 판매 종료 상품은 메모가 없어도 409)
		ProductStatus from = to == ProductStatus.ON ? ProductStatus.HIDDEN : ProductStatus.ON;
		if (product.getProductStatus() != from) {
			throw new BusinessException(ErrorCode.CONFLICT, MSG_ALREADY_DONE);
		}

		long unhandled = loanReportRepository.countByProductIdAndReportStatus(productId, ReportStatus.RECEIVED);
		if (to == ProductStatus.ON && unhandled > 0) {
			// 2. 다시 보이기: 미처리 신고가 남았으면 409
			throw new BusinessException(ErrorCode.UNHANDLED_REPORTS, MSG_UNHANDLED_REPORTS);
		}
		if (to == ProductStatus.HIDDEN && unhandled == 0 && memo == null) {
			// 미처리 신고가 없는 상품을 숨길 때는 숨기는 이유(메모) 필수 (처리가 끝난 신고만 있어도 같음)
			throw new BusinessException(ErrorCode.INVALID_INPUT, MSG_MEMO_REQUIRED);
		}

		// 3, 4, 5. 상태 바꾸기 + 이력 + 변경 기록 + 캐시: 그사이 다른 요청이 바꿨으면 안 바뀌어 409
		if (!changeStatus(productId, from, to, adminId, memo)) {
			throw new BusinessException(ErrorCode.CONFLICT, MSG_ALREADY_DONE);
		}
	}

	@Override
	@Transactional
	public boolean changeStatus(Long productId, ProductStatus from, ProductStatus to, Long adminId, String memo) {
		// 상태가 from인 것만 바꾸는 한 번의 UPDATE: 다른 요청이 먼저 바꿨으면 0줄이라 이력을 남기지 않음
		if (loanProductRepository.updateStatus(productId, from, to) == 0) {
			return false;
		}
		boolean isHide = to == ProductStatus.HIDDEN;
		ProductUpdateHistory history = productUpdateHistoryRepository.save(AdminAutoClosedServiceImpl.newHistory(
				isHide ? ActionType.HIDE : ActionType.SHOW, adminId, 1, 0, memo, LocalDateTime.now()));
		productSnapshotRepository.save(ProductSnapshot.builder()
				.historyId(history.getHistoryId())
				.productId(productId)
				.changeType(isHide ? ChangeType.HIDE : ChangeType.SHOW)
				.beforeData(AdminAutoClosedServiceImpl.statusJson(from))
				.build());
		memoryCache.clearProductCachesAfterCommit();	// 커밋 뒤에 (커밋 전에 비우면 옛 값이 다시 캐시될 수 있음)
		return true;
	}
}
