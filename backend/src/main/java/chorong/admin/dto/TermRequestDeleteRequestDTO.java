package chorong.admin.dto;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 용어 추가 요청 지우기 (ADMIN-13, API-66 DELETE) / 번호 목록 1개부터 100개까지 (B10)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TermRequestDeleteRequestDTO {

	@NotEmpty
	@Size(max = 100)
	private List<@NotNull Long> requestIds;
}
