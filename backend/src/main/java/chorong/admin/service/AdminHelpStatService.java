package chorong.admin.service;

import chorong.admin.dto.HelpStatResponseDTO;
import chorong.common.dto.PageInfo;
import chorong.help.entity.HelpType;

/*
 * 도움말 평가 현황 (ADMIN-15): 도움말 글마다 '도움돼요', '별로예요' 횟수 (HELP-06, help_stat)
 */
public interface AdminHelpStatService {

	/** 한 종류의 글 20건씩: 별로예요 많은 순 → 도움돼요 적은 순 → 글 번호 순 / page 1부터 (0 이하나 너무 큰 번호 400, PageInfo.checkPage) */
	PageInfo<HelpStatResponseDTO> getHelpStats(HelpType type, int page);
}
