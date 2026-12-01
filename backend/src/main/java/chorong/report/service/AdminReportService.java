package chorong.report.service;

import chorong.report.dto.AdminReportDetailResponseDTO;
import chorong.report.dto.AdminReportListResponseDTO;
import chorong.report.dto.ReportHandleRequestDTO;

/*
 * 신고 상품 처리 (SUE-02)
 */
public interface AdminReportService {

	/** 신고 상품 목록: filter OPEN 처리 대기(기본, 우선 확인 먼저 → 미처리 많은 순 → 마지막 신고 최신순), DONE, HIDDEN / page 1부터, 20건씩 */
	AdminReportListResponseDTO getReports(String filter, int page);

	/** 신고 상품 목록 CSV (지금 칩 기준, 목록과 같은 순서로 최대 CsvUtil.MAX_ROWS줄) */
	String exportReports(String filter);

	/** 상품 열기: 상품 현재 값 + 미처리 신고 목록 (없는 상품 404) */
	AdminReportDetailResponseDTO getReport(Long productId);

	/** 처리: 결과에 따라 상품 상태를 바꾸고, lastReportId까지의 미처리 신고를 완료로 */
	void handleReport(Long adminId, Long productId, ReportHandleRequestDTO request);
}
