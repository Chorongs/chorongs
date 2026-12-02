package chorong.common.dto;

import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonProperty;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * FastAPI 바뀐 상품 1개 미리 보기 응답 (GET /imports/{job_id}/items/{item_id}, ADMIN-04)
 * before, after = 상품 칸(DB 칼럼 이름) + tags + rates + dcls_month. 원문(raw_json)은 FastAPI가 빼고 보냄
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FastApiImportItemResponseDTO {

	@JsonProperty("item_id")
	private Long itemId;					// 항목 번호
	@JsonProperty("diff_type")
	private String diffType;				// NEW, CHANGE, REMOVE, REOPEN, CHECK
	@JsonProperty("product_id")
	private Long productId;					// 지금 상품 번호 (NEW는 null)
	@JsonProperty("changed_fields")
	private List<String> changedFields;		// 바뀐 칸 이름
	private Map<String, Object> before;		// 지금 사이트 값 (NEW는 null)
	private Map<String, Object> after;		// 반영할 값 (REMOVE는 null)
}
