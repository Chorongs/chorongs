package chorong.help.dto;

import chorong.help.entity.HelpType;
import chorong.help.entity.Vote;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// 내 평가 한 건 (GET /api/me/help-feedback)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class HelpFeedbackResponseDTO {

    private HelpType type;      // FAQ, TERM, TIP
    private Long targetKey;     // 대상 글 번호 (help_content.help_id)
    private Vote vote;          // UP, DOWN
}
