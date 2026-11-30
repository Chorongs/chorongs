package chorong.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import chorong.admin.dto.TermRequestDeleteRequestDTO;
import chorong.admin.dto.TermRequestResponseDTO;
import chorong.admin.service.AdminTermRequestService;
import chorong.common.dto.ApiResponse;
import chorong.common.dto.PageInfo;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/term-requests : 용어 추가 요청 목록, 고른 요청 지우기 (ADMIN-13, 관리자 모두)
 */
@RestController
@RequestMapping("/api/admin/term-requests")
@RequiredArgsConstructor
public class AdminTermRequestController {

	private final AdminTermRequestService adminTermRequestService;

	/** 목록: 요청 많은 순 20건씩 / page 1부터 */
	@GetMapping
	public ResponseEntity<ApiResponse<PageInfo<TermRequestResponseDTO>>> getTermRequests(
			@RequestParam(defaultValue = "1") int page) {
		return ResponseEntity.ok(ApiResponse.success(adminTermRequestService.getTermRequests(page)));
	}

	/** 고른 요청 지우기 { requestIds } → 204 */
	@DeleteMapping
	public ResponseEntity<Void> deleteTermRequests(@Valid @RequestBody TermRequestDeleteRequestDTO requestDTO) {
		adminTermRequestService.deleteTermRequests(requestDTO);
		return ResponseEntity.noContent().build();
	}
}
