package chorong.admin.service;

import chorong.admin.dto.TermRequestDeleteRequestDTO;
import chorong.admin.dto.TermRequestResponseDTO;
import chorong.common.dto.PageInfo;

/*
 * 용어 추가 요청 보기, 지우기 (ADMIN-13): 이용자가 사전에 없는 단어를 요청한 기록 (HELP-07, term_request)
 */
public interface AdminTermRequestService {

	/** 목록 20건씩: 요청 많은 순 → 마지막 요청 최신순 / page 1부터 (0 이하나 너무 큰 번호 400, PageInfo.checkPage) */
	PageInfo<TermRequestResponseDTO> getTermRequests(int page);

	/** 고른 요청 지우기 (사전에 넣었거나 넣지 않을 단어). 이미 지워진 번호는 넘어감 */
	void deleteTermRequests(TermRequestDeleteRequestDTO requestDTO);
}
