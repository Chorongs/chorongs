package chorong.report.service;

import chorong.report.dto.ReportRequestDTO;

/*
 * 상품 신고 (SUE-01)
 */
public interface ReportService {

	/** 신고 저장 (회원 상품당 1회) + 미처리 5건 이상이면 자동 숨김 */
	void saveReport(Long memberId, Long productId, ReportRequestDTO request);

	/** 이 회원이 이 상품을 신고했는지 (상품 상세 reported, PROD-01). 비회원(null)이나 찾을 수 없는 회원은 false */
	boolean isReported(Long memberId, Long productId);
}
