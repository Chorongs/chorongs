package chorong.admin.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import chorong.common.dto.FastApiImportItemResponseDTO;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 바뀐 상품 1개 미리 보기 (ADMIN-04, API-60): 지금 값(before)과 반영할 값(after)
 * before, after의 키는 DB 칼럼 이름 그대로 (changedFields와 같은 이름이라 화면이 바뀐 칸을 바로 찾음)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ImportItemResponseDTO {
	private Long itemId;
	private String diffType;				// NEW 신규, CHANGE 변경, REMOVE 판매 종료, REOPEN 다시 게시, CHECK 확인 필요
	private Long productId;					// NEW는 null
	private List<String> changedFields;		// 바뀐 칸 (칩 tags, 구간 금리 rates, 공시월 dcls_month)
	private Map<String, Object> before;		// 지금 사이트 값 (NEW는 null)
	private Map<String, Object> after;		// 반영할 값 (REMOVE는 null)

	public static ImportItemResponseDTO from(FastApiImportItemResponseDTO fast) {
		List<String> changedFields = fast.getChangedFields() == null ? List.of() : List.copyOf(fast.getChangedFields());
		return new ImportItemResponseDTO(fast.getItemId(), fast.getDiffType(), fast.getProductId(), changedFields,
				copyOrNull(fast.getBefore()), copyOrNull(fast.getAfter()));
	}

	// 받은 값을 복사해 담음 (빈 칸 null이 있어 Map.copyOf는 못 씀)
	private static Map<String, Object> copyOrNull(Map<String, Object> map) {
		return map == null ? null : Collections.unmodifiableMap(new LinkedHashMap<>(map));
	}
}
