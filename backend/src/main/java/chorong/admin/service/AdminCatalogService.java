package chorong.admin.service;

import java.util.List;

import chorong.admin.dto.CatalogResponseDTO;
import chorong.admin.dto.HistoryProductResponseDTO;
import chorong.admin.dto.HistoryResponseDTO;
import chorong.admin.dto.PublishResponseDTO;
import chorong.admin.dto.RollbackPreviewResponseDTO;
import chorong.admin.dto.RollbackRequestDTO;
import chorong.admin.entity.ActionType;
import chorong.common.dto.PageInfo;

/*
 * 게시 상품 현황, 반영 이력, 이력별 바뀐 상품, 되돌리기 미리보기, 되돌리기 (ADMIN-04, 05) / 되돌리기는 FastAPI에 요청
 */
public interface AdminCatalogService {

	/** 출처별 게시 상품 수, 현재 버전, 메뉴 옆 개수 (승인 대기 개수는 승인권자만, ADMIN-04) */
	CatalogResponseDTO getCatalog(Long adminId);

	/** 반영 이력 최신순 12건씩, actionType 없으면 전체 (ADMIN-05) */
	PageInfo<HistoryResponseDTO> getHistories(ActionType actionType, int page);

	/** 반영 이력 CSV (지금 칩 기준, 최신순 최대 CsvUtil.MAX_ROWS줄) */
	String exportHistories(ActionType actionType);

	/** 되돌리기 미리보기: 취소되는 이력 수, 바뀌는 상품 수, 숨김이 풀리는 상품의 미처리 신고 건수 + 기준 버전 (ADMIN-05) */
	RollbackPreviewResponseDTO getRollbackPreview(Long historyId);

	/** 되돌리기: FastAPI가 한 트랜잭션으로 처리, 성공하면 상품 캐시 비움 (ADMIN-05) */
	PublishResponseDTO rollback(Long adminId, RollbackRequestDTO request);

	/** 이력 1건에서 바뀐 상품 목록 (바뀌기 전 값 없이, 기록 순서). 없는 이력은 404 */
	List<HistoryProductResponseDTO> getHistoryProducts(Long historyId);

	/** 이력 1건에서 상품 1개 + 바뀌기 전 값. 그 이력에 없는 상품이면 404 */
	HistoryProductResponseDTO getHistoryProduct(Long historyId, Long productId);
}
