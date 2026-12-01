package chorong.admin.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import chorong.common.dto.FastApiImportItemResponseDTO;

/*
 * FastAPI 미리 보기 응답을 복사해 담는지 (원본이 바뀌어도 그대로, 빈 칸 null도 담음)
 */
class ImportItemResponseDTOTest {

	@Test
	void 원본_값을_바꿔도_응답_값은_그대로() {
		// Given
		Map<String, Object> after = new HashMap<>(Map.of("rate_min", 3.9));
		FastApiImportItemResponseDTO fast = new FastApiImportItemResponseDTO(9L, "NEW", null, List.of(), null, after);
		ImportItemResponseDTO response = ImportItemResponseDTO.from(fast);

		// When
		after.put("rate_min", 4.5);

		// Then
		assertEquals(3.9, response.getAfter().get("rate_min"));
	}

	@Test
	void 빈_칸_null도_그대로_담는다() {
		// Given
		Map<String, Object> before = new HashMap<>();
		before.put("limit_amount", null);
		FastApiImportItemResponseDTO fast = new FastApiImportItemResponseDTO(9L, "REMOVE", 1L, List.of(), before, null);

		// When
		ImportItemResponseDTO response = ImportItemResponseDTO.from(fast);

		// Then: 값이 null이어도 칸은 남아 있음 (칸을 빼면 get만으로는 구분이 안 되므로 칸이 있는지를 봄)
		assertTrue(response.getBefore().containsKey("limit_amount"));
	}
}
