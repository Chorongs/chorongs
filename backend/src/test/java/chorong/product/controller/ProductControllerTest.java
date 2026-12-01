package chorong.product.controller;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import chorong.common.dto.LoginMemberDTO;
import chorong.common.exception.GlobalExceptionHandler;
import chorong.common.util.SessionConst;
import chorong.product.dto.ProductDetailResponseDTO;
import chorong.product.repository.LoanProductRepository;
import chorong.product.repository.ProductRateRepository;
import chorong.product.repository.ProductTagRepository;
import chorong.product.repository.TagRepository;
import chorong.product.service.ProductService;
import chorong.product.service.ProductServiceImpl;
import chorong.report.service.ReportService;

/*
 * COM-01 GET /api/products?ids= 주소 테스트 (B2) / PROD-01 상세의 회원 번호는 세션에서만 (B3)
 * Service는 Mockito 가짜, 오류 응답은 GlobalExceptionHandler 그대로 사용
 */
class ProductControllerTest {

	private ProductService productService;
	private MockMvc mockMvc;

	@BeforeEach
	void setUp() {
		productService = mock(ProductService.class);
		mockMvc = MockMvcBuilders.standaloneSetup(new ProductController(productService))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	// ---- 공격 요청: 실제 ProductServiceImpl을 붙여 개수, 중복, 빈 값 검사가 주소까지 이어지는지 확인 ----

	private MockMvc realServiceMockMvc(LoanProductRepository loanProductRepository) {
		ProductServiceImpl realService = new ProductServiceImpl(loanProductRepository,
				mock(TagRepository.class), mock(ProductTagRepository.class), mock(ProductRateRepository.class),
				mock(ReportService.class));
		return MockMvcBuilders.standaloneSetup(new ProductController(realService))
				.setControllerAdvice(new GlobalExceptionHandler())
				.build();
	}

	@Test
	void ids가_3개면_400이고_상품을_조회하지_않는다() throws Exception {
		// Given
		LoanProductRepository loanProductRepository = mock(LoanProductRepository.class);

		// When, Then
		realServiceMockMvc(loanProductRepository).perform(get("/api/products").param("ids", "1,2,3"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(loanProductRepository);
	}

	@Test
	void ids에_같은_번호가_두_번이면_400이고_상품을_조회하지_않는다() throws Exception {
		// Given
		LoanProductRepository loanProductRepository = mock(LoanProductRepository.class);

		// When, Then
		realServiceMockMvc(loanProductRepository).perform(get("/api/products").param("ids", "1,1"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(loanProductRepository);
	}

	@Test
	void ids에_빈_값이_섞이면_400이고_상품을_조회하지_않는다() throws Exception {
		// Given
		LoanProductRepository loanProductRepository = mock(LoanProductRepository.class);

		// When, Then
		realServiceMockMvc(loanProductRepository).perform(get("/api/products").param("ids", ",1"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(loanProductRepository);
	}

	@Test
	void ids가_비어_있으면_400이고_상품을_조회하지_않는다() throws Exception {
		// Given
		LoanProductRepository loanProductRepository = mock(LoanProductRepository.class);

		// When, Then
		realServiceMockMvc(loanProductRepository).perform(get("/api/products").param("ids", ""))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
		verifyNoInteractions(loanProductRepository);
	}

	@Test
	void 숫자_아닌_id는_400() throws Exception {
		// Given, When, Then
		mockMvc.perform(get("/api/products").param("ids", "1,abc"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("INVALID_INPUT"));
	}

	@Test
	void 숫자_아닌_id면_Service를_부르지_않는다() throws Exception {
		// Given, When
		mockMvc.perform(get("/api/products").param("ids", "abc"));

		// Then
		verifyNoInteractions(productService);
	}

	@Test
	void 상품_상세는_로그인_회원이면_세션_회원_번호로_신고_여부를_찾는다() throws Exception {
		// Given: 세션 회원 7
		MockHttpSession session = new MockHttpSession();
		session.setAttribute(SessionConst.LOGIN_MEMBER, new LoginMemberDTO(7L, "회원", "2000", "01-01"));

		// When
		mockMvc.perform(get("/api/products/10").session(session));

		// Then
		verify(productService).getProduct(10L, 7L);
	}

	@Test
	void 상품_상세는_비회원이면_회원_번호_없이_찾는다() throws Exception {
		// Given: 세션 없음

		// When
		mockMvc.perform(get("/api/products/10"));

		// Then
		verify(productService).getProduct(10L, null);
	}

	@Test
	void ids를_쉼표로_보내면_번호_목록으로_Service에_전달한다() throws Exception {
		// Given
		ProductDetailResponseDTO first = new ProductDetailResponseDTO();
		first.setProductId(1L);
		ProductDetailResponseDTO second = new ProductDetailResponseDTO();
		second.setProductId(2L);
		when(productService.getCompareProducts(List.of(1L, 2L))).thenReturn(List.of(first, second));

		// When, Then
		mockMvc.perform(get("/api/products").param("ids", "1,2"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.success").value(true))
				.andExpect(jsonPath("$.data[0].productId").value(1))
				.andExpect(jsonPath("$.data[1].productId").value(2));
	}
}
