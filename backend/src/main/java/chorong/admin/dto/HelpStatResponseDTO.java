package chorong.admin.dto;

import chorong.help.entity.HelpType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 도움말 평가 현황 1줄 (ADMIN-15, API-69): 도움말 글 1개와 그 글의 평가 횟수 (평가가 없는 글은 0)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HelpStatResponseDTO {
	private Long helpId;
	private HelpType helpType;			// FAQ 자주 묻는 질문, TERM 용어, TIP 금융 TIP
	private Integer helpNo;				// 도움말 안 번호
	private String title;				// 글 제목 (용어는 용어 이름)
	private Integer helpfulCount;		// 도움돼요
	private Integer unhelpfulCount;		// 별로예요
	private Integer openCount;			// 연 횟수 (자주 묻는 질문만 셈, 그 밖은 0)
}
