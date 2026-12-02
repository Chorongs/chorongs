package chorong.history.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 최근 검색 기록 요청 (MEM-09): type (FILTER, SIMPLE), label (화면 글, 200자), condition (다시 검색할 조건 JSON 글, 4000자)
 * condition 4000자: 필터 8개 칩과 키워드를 모두 담아도 넘지 않는 길이. 아주 긴 글을 반복해 보내 DB를 채우는 것을 막음 (B2)
 */
@Data
@NoArgsConstructor
public class SearchHistoryRequestDTO {
    @NotBlank(message = "값을 입력해주세요")
    @Pattern(regexp = "FILTER|SIMPLE")
    private String type;
    @NotBlank(message = "값을 입력해주세요")
    @Size(max = 200)
    private String label;
    @NotBlank(message = "값을 입력해주세요")
    @Size(max = 4000)
    private String condition;

}
