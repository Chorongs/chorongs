package chorong.report.dto;

import chorong.report.entity.ReportType;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 상품 신고 요청 (SUE-01, API-37)
 * reportType: 6개 코드만 (모르는 값은 본문 형식 오류로 400) / content: 기타(ETC)만 필수, 100자
 * 앞뒤 공백 제거와 기타 내용 필수는 Service에서 확인
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReportRequestDTO {

	@NotNull
	private ReportType reportType;

	@Size(max = 100)
	private String content;
}
