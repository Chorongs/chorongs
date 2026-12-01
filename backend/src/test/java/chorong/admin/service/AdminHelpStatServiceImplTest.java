package chorong.admin.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.stream.IntStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import chorong.admin.dto.HelpStatResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.help.entity.HelpContent;
import chorong.help.entity.HelpStat;
import chorong.help.entity.HelpType;
import chorong.help.repository.HelpContentRepository;
import chorong.help.repository.HelpStatRepository;

/*
 * ADMIN-15 도움말 평가 현황: 글과 평가 횟수를 잇고, 별로예요 많은 순 → 도움돼요 적은 순 → 글 번호 순, 20건씩
 */
class AdminHelpStatServiceImplTest {

	private HelpContentRepository helpContentRepository;
	private HelpStatRepository helpStatRepository;
	private AdminHelpStatServiceImpl service;

	@BeforeEach
	void setUp() {
		helpContentRepository = mock(HelpContentRepository.class);
		helpStatRepository = mock(HelpStatRepository.class);
		service = new AdminHelpStatServiceImpl(helpContentRepository, helpStatRepository);
	}

	@Test
	void 별로예요가_많은_글이_위로() {
		// Given: 1번 글 별로예요 1, 2번 글 별로예요 5
		givenContents(content(1L, 1), content(2L, 2));
		givenStats(stat(HelpType.FAQ, 1L, 0, 1), stat(HelpType.FAQ, 2L, 0, 5));

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 1);

		// Then
		assertEquals(2L, result.getList().get(0).getHelpId());
	}

	@Test
	void 별로예요가_같으면_도움돼요가_적은_글이_위로() {
		// Given: 별로예요 둘 다 2, 도움돼요 1번 글 9, 2번 글 3
		givenContents(content(1L, 1), content(2L, 2));
		givenStats(stat(HelpType.FAQ, 1L, 9, 2), stat(HelpType.FAQ, 2L, 3, 2));

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 1);

		// Then
		assertEquals(2L, result.getList().get(0).getHelpId());
	}

	@Test
	void 횟수가_모두_같으면_글_번호_순() {
		// Given: 평가 없는 글 2개 (번호 7, 3)
		givenContents(content(1L, 7), content(2L, 3));
		givenStats();

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 1);

		// Then
		assertEquals(3, result.getList().get(0).getHelpNo());
	}

	@Test
	void 평가가_없는_글은_횟수_0() {
		// Given
		givenContents(content(1L, 1));
		givenStats();

		// When
		HelpStatResponseDTO row = service.getHelpStats(HelpType.FAQ, 1).getList().get(0);

		// Then
		assertEquals(new HelpStatResponseDTO(1L, HelpType.FAQ, 1, "글 1", 0, 0, 0), row);
	}

	@Test
	void 다른_종류의_평가는_섞이지_않음() {
		// Given: FAQ 1번 글, 같은 번호의 용어 평가 별로예요 4 (FAQ 평가 줄은 없음)
		givenContents(content(1L, 1));
		when(helpStatRepository.findByTargetType(HelpType.TERM)).thenReturn(List.of(stat(HelpType.TERM, 1L, 0, 4)));

		// When
		HelpStatResponseDTO row = service.getHelpStats(HelpType.FAQ, 1).getList().get(0);

		// Then
		assertEquals(0, row.getUnhelpfulCount());
	}

	@Test
	void 글마다_도움돼요_별로예요_연_횟수를_담음() {
		// Given
		givenContents(content(1L, 1));
		givenStats(stat(HelpType.FAQ, 1L, 6, 2));

		// When
		HelpStatResponseDTO row = service.getHelpStats(HelpType.FAQ, 1).getList().get(0);

		// Then
		assertEquals(new HelpStatResponseDTO(1L, HelpType.FAQ, 1, "글 1", 6, 2, 10), row);
	}

	@Test
	void 두_번째_쪽은_21번째_글부터() {
		// Given: 평가 없는 글 25개 (번호 1부터 25까지)
		givenContents(IntStream.rangeClosed(1, 25).mapToObj(no -> content((long) no, no)).toArray(HelpContent[]::new));
		givenStats();

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 2);

		// Then
		assertEquals(21, result.getList().get(0).getHelpNo());
	}

	@Test
	void 두_번째_쪽은_남은_5건() {
		// Given: 평가 없는 글 25개
		givenContents(IntStream.rangeClosed(1, 25).mapToObj(no -> content((long) no, no)).toArray(HelpContent[]::new));
		givenStats();

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 2);

		// Then
		assertEquals(5, result.getList().size());
	}

	@Test
	void 전체_수는_그_종류의_글_수() {
		// Given: 평가 없는 글 25개
		givenContents(IntStream.rangeClosed(1, 25).mapToObj(no -> content((long) no, no)).toArray(HelpContent[]::new));
		givenStats();

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 2);

		// Then
		assertEquals(25L, result.getTotal());
	}

	@Test
	void 글보다_뒤의_쪽은_빈_목록() {
		// Given: 글 1개
		givenContents(content(1L, 1));
		givenStats();

		// When
		PageInfo<HelpStatResponseDTO> result = service.getHelpStats(HelpType.FAQ, 3);

		// Then
		assertEquals(0, result.getList().size());
	}

	@Test
	void 쪽_번호가_0이면_400() {
		// Given, When
		BusinessException exception = assertThrows(BusinessException.class,
				() -> service.getHelpStats(HelpType.FAQ, 0));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}

	@Test
	void 쪽_번호가_0이면_글을_조회하지_않는다() {
		// Given, When
		assertThrows(BusinessException.class, () -> service.getHelpStats(HelpType.FAQ, 0));

		// Then
		verifyNoInteractions(helpContentRepository);
	}

	@Test
	void 쪽_번호가_너무_크면_400() {
		// Given, When: 앞 쪽들의 줄 수가 int 범위를 넘는 쪽
		BusinessException exception = assertThrows(BusinessException.class,
				() -> service.getHelpStats(HelpType.FAQ, Integer.MAX_VALUE));

		// Then
		assertEquals(ErrorCode.INVALID_INPUT, exception.getErrorCode());
	}

	private void givenContents(HelpContent... contents) {
		when(helpContentRepository.findByHelpTypeOrderByHelpNoAsc(HelpType.FAQ)).thenReturn(List.of(contents));
	}

	// FAQ 평가 줄 (다른 종류는 조회 결과가 빈 목록)
	private void givenStats(HelpStat... stats) {
		when(helpStatRepository.findByTargetType(HelpType.FAQ)).thenReturn(List.of(stats));
	}

	// FAQ 글 (제목은 '글 번호')
	private static HelpContent content(Long helpId, int helpNo) {
		return HelpContent.builder().helpId(helpId).helpType(HelpType.FAQ).helpNo(helpNo).title("글 " + helpNo).build();
	}

	// 평가 줄: 대상 글 번호를 글자로 (연 횟수는 10)
	private static HelpStat stat(HelpType type, Long helpId, long helpful, long unhelpful) {
		return HelpStat.builder().targetType(type).targetKey(String.valueOf(helpId))
				.openCount(10L).helpfulCount(helpful).unhelpfulCount(unhelpful).build();
	}
}
