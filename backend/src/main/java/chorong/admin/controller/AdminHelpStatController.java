package chorong.admin.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import chorong.admin.dto.HelpStatResponseDTO;
import chorong.admin.service.AdminHelpStatService;
import chorong.common.dto.ApiResponse;
import chorong.common.dto.PageInfo;
import chorong.help.entity.HelpType;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/help-stats : 도움말 평가 현황 (ADMIN-15, 관리자 모두)
 */
@RestController
@RequestMapping("/api/admin/help-stats")
@RequiredArgsConstructor
public class AdminHelpStatController {

	private final AdminHelpStatService adminHelpStatService;

	/** 한 종류의 글 20건씩 / type FAQ, TERM, TIP (모르는 값은 400), page 1부터 */
	@GetMapping
	public ResponseEntity<ApiResponse<PageInfo<HelpStatResponseDTO>>> getHelpStats(
			@RequestParam HelpType type, @RequestParam(defaultValue = "1") int page) {
		return ResponseEntity.ok(ApiResponse.success(adminHelpStatService.getHelpStats(type, page)));
	}
}
