package chorong.admin.service;

import chorong.admin.dto.AdminQuestionDeleteRequestDTO;
import chorong.admin.dto.AdminQuestionResponseDTO;
import chorong.common.dto.PageInfo;

/*
 * 도움말 의견 보기, 지우기 (ADMIN-14): 이용자가 도움말 '의견 남기기'(HELP-05, help_question)로 보낸 글
 */
public interface AdminQuestionService {

	/** 목록 20건씩: 최신순 / page 1부터 (0 이하나 너무 큰 번호 400, PageInfo.checkPage) */
	PageInfo<AdminQuestionResponseDTO> getQuestions(int page);

	/** 고른 의견 지우기 (읽고 반영했거나 개인정보가 적힌 의견). 이미 지워진 번호는 넘어감 */
	void deleteQuestions(AdminQuestionDeleteRequestDTO requestDTO);
}
