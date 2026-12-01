package chorong.admin.service;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import chorong.admin.dto.HelpStatResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.help.entity.HelpContent;
import chorong.help.entity.HelpStat;
import chorong.help.entity.HelpType;
import chorong.help.repository.HelpContentRepository;
import chorong.help.repository.HelpStatRepository;
import lombok.RequiredArgsConstructor;

/*
 * ADMIN-15 도움말 평가 현황
 * 도움말 글(help_content)은 종류마다 수십 개라 한 종류를 모두 읽어 평가 횟수(help_stat)와 이어 붙인 뒤 정렬하고 나눔
 * 평가 줄은 글 번호(help_id)를 글자로 저장한 target_key로 이음 (종류마다 한 줄). 평가가 없는 글은 횟수 0
 * 정렬: 별로예요 많은 순 → 도움돼요 적은 순 → 글 번호 순 (고칠 글이 위로)
 */
@Service
@RequiredArgsConstructor
public class AdminHelpStatServiceImpl implements AdminHelpStatService {

	private static final int PAGE_SIZE = 20;		// 한 쪽 (공통 기본 20)
	private static final Comparator<HelpStatResponseDTO> ORDER = Comparator
			.comparing(HelpStatResponseDTO::getUnhelpfulCount, Comparator.reverseOrder())
			.thenComparing(HelpStatResponseDTO::getHelpfulCount)
			.thenComparing(HelpStatResponseDTO::getHelpNo);

	private final HelpContentRepository helpContentRepository;
	private final HelpStatRepository helpStatRepository;

	@Override
	@Transactional(readOnly = true)
	public PageInfo<HelpStatResponseDTO> getHelpStats(HelpType type, int page) {
		PageInfo.checkPage(page, PAGE_SIZE);
		// (종류, target_key)는 DB에서 겹치지 않음 (uq_help_stat)
		Map<String, HelpStat> stats = helpStatRepository.findByTargetType(type).stream()
				.collect(Collectors.toMap(HelpStat::getTargetKey, Function.identity()));
		List<HelpStatResponseDTO> rows = helpContentRepository.findByHelpTypeOrderByHelpNoAsc(type).stream()
				.map(content -> toResponse(content, stats.get(String.valueOf(content.getHelpId()))))
				.sorted(ORDER)
				.toList();
		// checkPage가 (page - 1) * PAGE_SIZE를 int 범위 안으로 막아 넘치지 않음. 마지막 쪽 뒤는 빈 목록
		int from = (int) Math.min((long) (page - 1) * PAGE_SIZE, rows.size());
		int to = Math.min(from + PAGE_SIZE, rows.size());
		return new PageInfo<>(List.copyOf(rows.subList(from, to)), (long) rows.size(), page, PAGE_SIZE);
	}

	private static HelpStatResponseDTO toResponse(HelpContent content, HelpStat stat) {
		return HelpStatResponseDTO.builder()
				.helpId(content.getHelpId())
				.helpType(content.getHelpType())
				.helpNo(content.getHelpNo())
				.title(content.getTitle())
				.helpfulCount(stat == null ? 0 : Math.toIntExact(stat.getHelpfulCount()))
				.unhelpfulCount(stat == null ? 0 : Math.toIntExact(stat.getUnhelpfulCount()))
				.openCount(stat == null ? 0 : Math.toIntExact(stat.getOpenCount()))
				.build();
	}
}
