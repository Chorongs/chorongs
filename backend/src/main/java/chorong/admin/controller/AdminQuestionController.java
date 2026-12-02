package chorong.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import chorong.admin.dto.AdminQuestionDeleteRequestDTO;
import chorong.admin.dto.AdminQuestionResponseDTO;
import chorong.admin.service.AdminQuestionService;
import chorong.common.dto.ApiResponse;
import chorong.common.dto.PageInfo;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/questions : 도움말 의견 목록, 고른 의견 지우기 (ADMIN-14, 관리자 모두)
 */
@RestController
@RequestMapping("/api/admin/questions")
@RequiredArgsConstructor
public class AdminQuestionController {

	private final AdminQuestionService adminQuestionService;

	/** 목록: 최신순 20건씩 / page 1부터 */
	@GetMapping
	public ResponseEntity<ApiResponse<PageInfo<AdminQuestionResponseDTO>>> getQuestions(
			@RequestParam(defaultValue = "1") int page) {
		return ResponseEntity.ok(ApiResponse.success(adminQuestionService.getQuestions(page)));
	}

	/** 고른 의견 지우기 { questionIds } → 204 */
	@DeleteMapping
	public ResponseEntity<Void> deleteQuestions(@Valid @RequestBody AdminQuestionDeleteRequestDTO requestDTO) {
		adminQuestionService.deleteQuestions(requestDTO);
		return ResponseEntity.noContent().build();
	}
}
