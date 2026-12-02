package chorong.product.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import chorong.common.dto.ApiResponse;
import chorong.common.dto.LoginMemberDTO;
import chorong.common.util.LoginUtil;
import chorong.product.dto.ProductDetailResponseDTO;
import chorong.product.service.ProductService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;

@RestController
@RequestMapping("/api/products")
@RequiredArgsConstructor
public class ProductController {

	private final ProductService productService;

	// PROD-01 상품 상세 (숫자 아닌 id는 400, 없는 상품은 404) / 로그인 회원이면 내가 신고했는지(reported)도 채움
	@GetMapping("/{id}")
	public ResponseEntity<ApiResponse<ProductDetailResponseDTO>> getProduct(@PathVariable Long id,
			HttpServletRequest httpRequest) {
		// 비회원 요청에 세션을 새로 만들지 않게 getSession(false)
		LoginMemberDTO loginMember = LoginUtil.getLoginMember(httpRequest.getSession(false));
		Long memberId = loginMember == null ? null : loginMember.getMemberId();
		return ResponseEntity.ok(ApiResponse.success(productService.getProduct(id, memberId)));
	}

	// COM-01 비교용 상품 1~2개 (ids 없는 GET /api/products는 search의 SearchController)
	// "1,2" -> [1, 2], 숫자 아닌 id는 GlobalExceptionHandler가 400, 개수(1~2개)는 Service에서 확인
	@GetMapping(params = "ids")
	public ResponseEntity<ApiResponse<List<ProductDetailResponseDTO>>> getCompareProducts(
			@RequestParam List<Long> ids) {
		return ResponseEntity.ok(ApiResponse.success(productService.getCompareProducts(ids)));
	}

	// RANK-03 상품 조회 기록 (조회수 +1, 세션당 1회, 비회원 포함, 응답 204)
	@PostMapping("/{id}/views")
	public ResponseEntity<Void> recordView(@PathVariable Long id, HttpSession session) {
		productService.recordView(id, session);
		return ResponseEntity.noContent().build();
	}
}
