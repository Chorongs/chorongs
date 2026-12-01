package chorong.admin.service;

import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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
import lombok.RequiredArgsConstructor;

/*
 * ADMIN-13 용어 추가 요청 보기, 지우기
 * 정렬: 요청 많은 순 → 마지막 요청 최신순 → 번호 (같은 값이면 쪽마다 순서가 바뀌지 않게)
 * 지우기는 고른 번호를 한 번에 (deleteAllByIdInBatch). 다른 관리자가 먼저 지운 번호는 지울 줄이 없어 그냥 넘어감
 * 사전에 있음: 요청한 뒤 도움말 적재로 사전 용어(help_content TERM)에 들어간 단어인지. 띄어쓰기를 빼고 소문자로 맞춰 비교 ('LTV 비율' = 'ltv비율')
 */
@Service
@RequiredArgsConstructor
public class AdminTermRequestServiceImpl implements AdminTermRequestService {

	private static final int PAGE_SIZE = 20;		// 한 쪽 (공통 기본 20)
	// 요청 많은 순 → 마지막 요청 최신순 → 번호 순 (같은 값이어도 쪽마다 순서가 바뀌지 않게)
	private static final Sort ORDER = Sort.by(Sort.Order.desc("requestCount"), Sort.Order.desc("lastRequestedAt"),
			Sort.Order.asc("requestId"));

	private final TermRequestRepository termRequestRepository;
	private final HelpContentRepository helpContentRepository;

	@Override
	@Transactional(readOnly = true)
	public PageInfo<TermRequestResponseDTO> getTermRequests(int page) {
		if (page < 1) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		Page<TermRequest> result = termRequestRepository.findAll(PageRequest.of(page - 1, PAGE_SIZE, ORDER));
		Set<String> dictionary = helpContentRepository.findByHelpTypeOrderByHelpNoAsc(HelpType.TERM).stream()
				.map(HelpContent::getTitle)
				.map(AdminTermRequestServiceImpl::normalize)
				.collect(Collectors.toSet());
		return new PageInfo<>(result.getContent().stream().map(row -> toResponse(row, dictionary)).toList(),
				result.getTotalElements(), page, PAGE_SIZE);
	}

	// 비교용 단어: 띄어쓰기를 모두 빼고 소문자로 (없으면 빈 글)
	static String normalize(String word) {
		return word == null ? "" : word.replaceAll("\\s+", "").toLowerCase(Locale.ROOT);
	}

	@Override
	@Transactional
	public void deleteTermRequests(TermRequestDeleteRequestDTO requestDTO) {
		termRequestRepository.deleteAllByIdInBatch(requestDTO.getRequestIds());
	}

	private TermRequestResponseDTO toResponse(TermRequest termRequest, Set<String> dictionary) {
		return TermRequestResponseDTO.builder()
				.requestId(termRequest.getRequestId())
				.termWord(termRequest.getTermWord())
				.requestCount(termRequest.getRequestCount())
				.createdAt(termRequest.getCreatedAt())
				.lastRequestedAt(termRequest.getLastRequestedAt())
				.inDictionary(dictionary.contains(normalize(termRequest.getTermWord())))
				.build();
	}
}
