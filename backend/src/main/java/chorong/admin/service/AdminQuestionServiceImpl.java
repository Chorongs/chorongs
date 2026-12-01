package chorong.admin.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import chorong.admin.dto.AdminQuestionDeleteRequestDTO;
import chorong.admin.dto.AdminQuestionResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.help.entity.HelpQuestion;
import chorong.help.repository.HelpQuestionRepository;
import lombok.RequiredArgsConstructor;

/*
 * ADMIN-14 도움말 의견 보기, 지우기
 * 지우기는 고른 번호를 한 번에 (deleteAllByIdInBatch). 다른 관리자가 먼저 지운 번호는 지울 줄이 없어 그냥 넘어감
 */
@Service
@RequiredArgsConstructor
public class AdminQuestionServiceImpl implements AdminQuestionService {

	private static final int PAGE_SIZE = 20;		// 한 쪽 (공통 기본 20)
	// 최신순 → 번호 큰 순 (같은 시각이어도 쪽마다 순서가 바뀌지 않게)
	private static final Sort ORDER = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("questionId"));
	private static final String MEMBER_YES = "Y";	// help_question.member_yn 회원이 보낸 의견

	private final HelpQuestionRepository helpQuestionRepository;

	@Override
	@Transactional(readOnly = true)
	public PageInfo<AdminQuestionResponseDTO> getQuestions(int page) {
		if (page < 1) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		Page<HelpQuestion> result = helpQuestionRepository.findAll(PageRequest.of(page - 1, PAGE_SIZE, ORDER));
		return new PageInfo<>(result.getContent().stream().map(AdminQuestionServiceImpl::toResponse).toList(),
				result.getTotalElements(), page, PAGE_SIZE);
	}

	@Override
	@Transactional
	public void deleteQuestions(AdminQuestionDeleteRequestDTO requestDTO) {
		helpQuestionRepository.deleteAllByIdInBatch(requestDTO.getQuestionIds());
	}

	private static AdminQuestionResponseDTO toResponse(HelpQuestion question) {
		return AdminQuestionResponseDTO.builder()
				.questionId(question.getQuestionId())
				.content(question.getContent())
				.member(MEMBER_YES.equals(question.getMemberYn()))
				.createdAt(question.getCreatedAt())
				.build();
	}
}
