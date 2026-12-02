package chorong.admin.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import chorong.admin.dto.ProductStatusRequestDTO;
import chorong.admin.service.AdminProductService;
import chorong.common.dto.ApiResponse;
import chorong.common.util.AdminUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

/*
 * /api/admin/products/{id}        : 상품 1개 전체 값 보기 (신고 상품 확인, FastAPI GET /products/{id})
 * /api/admin/products/{id}/status : 상품 숨기기, 다시 보이기 (ADMIN-11)
 */
@RestController
@RequestMapping("/api/admin/products")
@RequiredArgsConstructor
public class AdminProductController {

	private final AdminProductService adminProductService;

	/** 상품 1개 전체 값 (키는 DB 칼럼 이름, 숨김 상품 포함, 없으면 404) */
	@GetMapping("/{id}")
	public ResponseEntity<ApiResponse<Map<String, Object>>> getProduct(@PathVariable Long id) {
		return ResponseEntity.ok(ApiResponse.success(adminProductService.getProduct(id)));
	}

	/** status HIDDEN 숨김, ON 게시 → 204 */
	@PatchMapping("/{id}/status")
	public ResponseEntity<Void> updateProductStatus(@PathVariable Long id,
			@Valid @RequestBody ProductStatusRequestDTO requestDTO, HttpServletRequest request) {
		adminProductService.updateProductStatus(AdminUtil.getAdminId(request.getSession(false)), id, requestDTO);
		return ResponseEntity.noContent().build();
	}
}
