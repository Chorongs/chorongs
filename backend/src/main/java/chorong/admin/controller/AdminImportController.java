package chorong.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import chorong.admin.dto.ImportItemResponseDTO;
import chorong.admin.dto.ImportRequestDTO;
import chorong.admin.dto.ImportStatusResponseDTO;
import chorong.admin.dto.PublishRequestDTO;
import chorong.admin.dto.PublishResponseDTO;
import chorong.admin.service.AdminImportService;
import chorong.common.dto.ApiResponse;
import chorong.common.util.AdminUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/imports/** : 갱신 시작, 최근 작업 ([최신 상품 불러오기]), 진행, 비교 결과, 항목 미리 보기, 반영 (ADMIN-04)
 */
@RestController
@RequestMapping("/api/admin/imports")
@RequiredArgsConstructor
public class AdminImportController {

	private final AdminImportService adminImportService;

	/** 갱신 시작 → 작업 번호 (jobId만 채움) */
	@PostMapping
	public ResponseEntity<ApiResponse<ImportStatusResponseDTO>> startImport(
			@Valid @RequestBody ImportRequestDTO requestDTO, HttpServletRequest request) {
		Long adminId = AdminUtil.getAdminId(request.getSession(false));
		return ResponseEntity.ok(ApiResponse.success(adminImportService.startImport(adminId, requestDTO)));
	}

	/** 가장 최근 작업 (화면을 다시 열었을 때 이어서 보기, 작업이 없으면 404) / '{id}'보다 먼저 맞춰지는 고정 주소 */
	@GetMapping("/latest")
	public ResponseEntity<ApiResponse<ImportStatusResponseDTO>> getLatestImport() {
		return ResponseEntity.ok(ApiResponse.success(adminImportService.getLatestImport()));
	}

	/** 진행 확인, 비교 결과 */
	@GetMapping("/{id}")
	public ResponseEntity<ApiResponse<ImportStatusResponseDTO>> getImport(@PathVariable Long id) {
		return ResponseEntity.ok(ApiResponse.success(adminImportService.getImport(id)));
	}

	/** 바뀐 상품 1개 미리 보기 (지금 값, 반영할 값) */
	@GetMapping("/{id}/items/{itemId}")
	public ResponseEntity<ApiResponse<ImportItemResponseDTO>> getImportItem(@PathVariable Long id,
			@PathVariable Long itemId) {
		return ResponseEntity.ok(ApiResponse.success(adminImportService.getImportItem(id, itemId)));
	}

	/** 고른 항목만 사이트에 반영 → 새 버전 */
	@PostMapping("/{id}/publish")
	public ResponseEntity<ApiResponse<PublishResponseDTO>> publishImport(@PathVariable Long id,
			@Valid @RequestBody PublishRequestDTO requestDTO, HttpServletRequest request) {
		Long adminId = AdminUtil.getAdminId(request.getSession(false));
		return ResponseEntity.ok(ApiResponse.success(adminImportService.publishImport(adminId, id, requestDTO)));
	}
}
