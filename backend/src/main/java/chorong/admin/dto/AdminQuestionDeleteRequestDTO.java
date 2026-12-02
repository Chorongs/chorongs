package chorong.admin.dto;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 도움말 의견 지우기 (ADMIN-14, API-68 DELETE) / 번호 목록 1개부터 100개까지 (B10)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdminQuestionDeleteRequestDTO {

	@NotEmpty
	@Size(max = 100)
	private List<@NotNull Long> questionIds;
}
