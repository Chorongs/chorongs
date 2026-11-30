package chorong.admin.dto;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 용어 추가 요청 목록 1줄 (ADMIN-13, API-66)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TermRequestResponseDTO {
	private Long requestId;
	private String termWord;		// 요청한 단어
	private Integer requestCount;	// 요청 횟수 (같은 단어는 1줄에 횟수만 더함)
	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime createdAt;		// 처음 요청
	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime lastRequestedAt;	// 마지막 요청
	private boolean inDictionary;	// 사전 용어(help_content TERM 이름)에 같은 단어가 있음 (띄어쓰기, 대소문자 무시)
}
