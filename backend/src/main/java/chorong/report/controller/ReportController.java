package chorong.report.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import chorong.common.util.LoginUtil;
import chorong.common.util.RequestLimiter;
import chorong.report.dto.ReportRequestDTO;
import chorong.report.service.ReportService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ReportController {

	private final ReportService reportService;
	private final RequestLimiter requestLimiter;

	// SUE-01 상품 신고 (회원만, LoginInterceptor가 먼저 401 / 같은 세션 1분 10회 넘으면 429) → 201 본문 없음
	@PostMapping("/{id}/reports")
	public ResponseEntity<Void> saveReport(@PathVariable Long id, @Valid @RequestBody ReportRequestDTO request,
			HttpServletRequest httpRequest) {
		requestLimiter.check("report", httpRequest);
		Long memberId = LoginUtil.getMemberId(httpRequest.getSession(false));
		reportService.saveReport(memberId, id, request);
		return ResponseEntity.status(HttpStatus.CREATED).build();
	}
}
