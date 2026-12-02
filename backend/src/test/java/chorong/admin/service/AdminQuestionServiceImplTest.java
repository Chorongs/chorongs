package chorong.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import chorong.admin.dto.AdminQuestionDeleteRequestDTO;
import chorong.admin.dto.AdminQuestionResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.help.entity.HelpQuestion;
import chorong.help.repository.HelpQuestionRepository;

/*
 * ADMIN-14 도움말 의견 보기, 지우기
 */
class AdminQuestionServiceImplTest {

	private HelpQuestionRepository helpQuestionRepository;
	private AdminQuestionServiceImpl service;

	@BeforeEach
	void setUp() {
		helpQuestionRepository = mock(HelpQuestionRepository.class);
		service = new AdminQuestionServiceImpl(helpQuestionRepository);
	}

	@Test
	void 목록_2쪽은_0부터_센_쪽_번호_1로_요청() {
		// Given, When
		Pageable pageable = requestedPage(2);

		// Then
		assertEquals(1, pageable.getPageNumber());
	}

	@Test
	void 목록은_20건씩_요청() {
		// Given, When
		Pageable pageable = requestedPage(2);

		// Then
		assertEquals(20, pageable.getPageSize());
	}

	@Test
	void 목록은_최신순_다음_번호_큰_순으로_요청() {
		// Given, When
		Pageable pageable = requestedPage(2);

		// Then
		assertEquals(Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("questionId")), pageable.getSort());
	}

	@Test
	void 목록_줄에_번호와_글과_시각을_담음() {
		// Given
		LocalDateTime at = LocalDateTime.of(2026, 12, 1, 9, 30);
		givenQuestion(HelpQuestion.builder().questionId(4L).content("비교표가 있으면 좋겠어요").memberYn("Y").createdAt(at).build());

		// When
		PageInfo<AdminQuestionResponseDTO> result = service.getQuestions(1);

		// Then
		assertEquals(new AdminQuestionResponseDTO(4L, "비교표가 있으면 좋겠어요", true, at), result.getList().get(0));
	}

	@Test
	void 회원이_보낸_의견은_회원() {
		// Given
		givenQuestion(HelpQuestion.builder().questionId(1L).content("의견입니다 열자").memberYn("Y").build());

		// When
		PageInfo<AdminQuestionResponseDTO> result = service.getQuestions(1);

		// Then
		assertTrue(result.getList().get(0).isMember());
	}

	@Test
	void 비회원이_보낸_의견은_회원_아님() {
		// Given
		givenQuestion(HelpQuestion.builder().questionId(1L).content("의견입니다 열자").memberYn("N").build());

		// When
		PageInfo<AdminQuestionResponseDTO> result = service.getQuestions(1);

		// Then
		assertFalse(result.getList().get(0).isMember());
	}

	@Test
	void 쪽_번호가_0이면_400() {
		// Given, When
		BusinessException exception = assertThrows(BusinessException.class, () -> service.getQuestions(0));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}

	@Test
	void 쪽_번호가_0이면_의견을_조회하지_않는다() {
		// Given, When
		assertThrows(BusinessException.class, () -> service.getQuestions(0));

		// Then
		verifyNoInteractions(helpQuestionRepository);
	}

	@Test
	void 고른_번호를_한_번에_지움() {
		// Given
		AdminQuestionDeleteRequestDTO requestDTO = new AdminQuestionDeleteRequestDTO(List.of(3L, 5L));

		// When
		service.deleteQuestions(requestDTO);

		// Then
		verify(helpQuestionRepository).deleteAllByIdInBatch(List.of(3L, 5L));
	}

	// page쪽 목록을 부르고 Repository에 넘어간 쪽 정보를 꺼냄
	private Pageable requestedPage(int page) {
		when(helpQuestionRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));
		service.getQuestions(page);
		ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
		verify(helpQuestionRepository).findAll(captor.capture());
		return captor.getValue();
	}

	private void givenQuestion(HelpQuestion question) {
		when(helpQuestionRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(question)));
	}
}
