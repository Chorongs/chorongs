package chorong.report.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import chorong.common.dto.ApiResponse;
import chorong.common.util.AdminUtil;
import chorong.common.util.CsvUtil;
import chorong.report.dto.AdminReportDetailResponseDTO;
import chorong.report.dto.AdminReportListResponseDTO;
import chorong.report.dto.ReportHandleRequestDTO;
import chorong.report.service.AdminReportService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/reports : 신고 상품 목록, 목록 CSV, 상품 열기, 처리 (SUE-02, 관리자 확인은 AdminInterceptor)
 */
@RestController
@RequestMapping("/api/admin/reports")
@RequiredArgsConstructor
public class AdminReportController {

	private final AdminReportService adminReportService;

	/** 목록: filter OPEN 처리 대기(기본), DONE, HIDDEN / page 1부터 */
	@GetMapping
	public ResponseEntity<ApiResponse<AdminReportListResponseDTO>> getReports(
			@RequestParam(required = false) String filter,
			@RequestParam(defaultValue = "1") int page) {
		return ResponseEntity.ok(ApiResponse.success(adminReportService.getReports(filter, page)));
	}

	/** 목록 CSV 내려받기 (지금 칩 기준) */
	@GetMapping("/export")
	public ResponseEntity<byte[]> exportReports(@RequestParam(required = false) String filter) {
		return CsvUtil.download("신고_상품_목록.csv", adminReportService.exportReports(filter));
	}

	/** 상품 열기: 상품 현재 값 + 미처리 신고 목록 */
	@GetMapping("/{productId}")
	public ResponseEntity<ApiResponse<AdminReportDetailResponseDTO>> getReport(@PathVariable Long productId) {
		return ResponseEntity.ok(ApiResponse.success(adminReportService.getReport(productId)));
	}

	/** 처리 → 204 */
	@PatchMapping("/{productId}")
	public ResponseEntity<Void> handleReport(@PathVariable Long productId,
			@Valid @RequestBody ReportHandleRequestDTO requestDTO, HttpServletRequest request) {
		adminReportService.handleReport(AdminUtil.getAdminId(request.getSession(false)), productId, requestDTO);
		return ResponseEntity.noContent().build();
	}
}
