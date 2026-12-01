package chorong.admin.dto;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 도움말 의견 목록 1줄 (ADMIN-14, API-68): 이용자가 도움말 '의견 남기기'(HELP-05)로 보낸 글
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminQuestionResponseDTO {
	private Long questionId;
	private String content;		// 의견 글 (저장된 그대로, 화면은 글자로만 보임)
	private boolean member;		// 회원이 보낸 의견 (회원 번호는 저장하지 않아 회원 여부만)
	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime createdAt;	// 보낸 시각
}
