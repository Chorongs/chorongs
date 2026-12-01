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

import chorong.admin.dto.TermRequestDeleteRequestDTO;
import chorong.admin.dto.TermRequestResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.help.entity.HelpContent;
import chorong.help.entity.HelpType;
import chorong.help.entity.TermRequest;
import chorong.help.repository.HelpContentRepository;
import chorong.help.repository.TermRequestRepository;

/*
 * ADMIN-13 용어 추가 요청 보기, 지우기
 */
class AdminTermRequestServiceImplTest {

	private TermRequestRepository termRequestRepository;
	private HelpContentRepository helpContentRepository;
	private AdminTermRequestServiceImpl service;

	@BeforeEach
	void setUp() {
		termRequestRepository = mock(TermRequestRepository.class);
		helpContentRepository = mock(HelpContentRepository.class);
		when(helpContentRepository.findByHelpTypeOrderByHelpNoAsc(HelpType.TERM)).thenReturn(List.of());
		service = new AdminTermRequestServiceImpl(termRequestRepository, helpContentRepository);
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
	void 목록은_요청_많은_순_다음_마지막_요청_최신순_다음_번호_순으로_요청() {
		// Given, When
		Pageable pageable = requestedPage(2);

		// Then
		assertEquals("requestCount: DESC,lastRequestedAt: DESC,requestId: ASC", pageable.getSort().toString());
	}

	@Test
	void 목록_줄에_단어와_횟수와_시각을_담음() {
		// Given
		LocalDateTime first = LocalDateTime.of(2026, 11, 20, 9, 0);
		LocalDateTime last = LocalDateTime.of(2026, 11, 29, 18, 30);
		TermRequest row = TermRequest.builder().requestId(7L).termWord("거치기간").requestCount(3)
				.createdAt(first).lastRequestedAt(last).build();
		when(termRequestRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(row)));

		// When
		PageInfo<TermRequestResponseDTO> result = service.getTermRequests(1);

		// Then
		assertEquals(new TermRequestResponseDTO(7L, "거치기간", 3, first, last, false), result.getList().get(0));
	}

	@Test
	void 사전_용어와_띄어쓰기_대소문자만_다르면_사전에_있음() {
		// Given: 사전 용어 'LTV 비율', 요청 단어 'ltv비율'
		givenDictionaryAndRequest("ltv비율");

		// When
		PageInfo<TermRequestResponseDTO> result = service.getTermRequests(1);

		// Then
		assertTrue(result.getList().get(0).isInDictionary());
	}

	@Test
	void 사전에_없는_단어는_사전에_없음() {
		// Given: 사전 용어 'LTV 비율', 요청 단어 '거치기간'
		givenDictionaryAndRequest("거치기간");

		// When
		PageInfo<TermRequestResponseDTO> result = service.getTermRequests(1);

		// Then
		assertFalse(result.getList().get(0).isInDictionary());
	}

	@Test
	void 쪽_번호가_0이면_400() {
		// Given, When
		BusinessException exception = assertThrows(BusinessException.class, () -> service.getTermRequests(0));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}

	@Test
	void 쪽_번호가_0이면_요청_목록을_조회하지_않는다() {
		// Given, When
		assertThrows(BusinessException.class, () -> service.getTermRequests(0));

		// Then
		verifyNoInteractions(termRequestRepository);
	}

	@Test
	void 고른_번호를_한_번에_지움() {
		// Given
		TermRequestDeleteRequestDTO requestDTO = new TermRequestDeleteRequestDTO(List.of(3L, 5L));

		// When
		service.deleteTermRequests(requestDTO);

		// Then
		verify(termRequestRepository).deleteAllByIdInBatch(List.of(3L, 5L));
	}

	// page쪽 목록을 부르고 Repository에 넘어간 쪽 정보를 꺼냄
	private Pageable requestedPage(int page) {
		when(termRequestRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of()));
		service.getTermRequests(page);
		ArgumentCaptor<Pageable> captor = ArgumentCaptor.forClass(Pageable.class);
		verify(termRequestRepository).findAll(captor.capture());
		return captor.getValue();
	}

	// 사전 용어 'LTV 비율' 1개 + 요청 단어 1줄
	private void givenDictionaryAndRequest(String termWord) {
		when(helpContentRepository.findByHelpTypeOrderByHelpNoAsc(HelpType.TERM))
				.thenReturn(List.of(HelpContent.builder().helpType(HelpType.TERM).title("LTV 비율").build()));
		TermRequest row = TermRequest.builder().requestId(1L).termWord(termWord).requestCount(1).build();
		when(termRequestRepository.findAll(any(Pageable.class))).thenReturn(new PageImpl<>(List.of(row)));
	}
}
