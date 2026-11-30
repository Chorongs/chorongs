package chorong.report.dto;

import chorong.report.entity.ReportResult;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 신고 상품 처리 요청 (SUE-02, API-39 PATCH)
 * result: OK, FIX, CLOSE (모르는 값은 본문 형식 오류로 400) / memo: 100자
 * keepHidden: 정보 수정(FIX)일 때 필수 (Service에서 확인, 다른 결과면 무시)
 * lastReportId: 화면에 보인 마지막 신고 번호 (그 번호까지의 미처리 신고만 완료. 동시 처리도 이 번호와 상품 행 잠금으로 막음)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ReportHandleRequestDTO {

	@NotNull
	private ReportResult result;

	@Size(max = 100)
	private String memo;

	private Boolean keepHidden;

	@NotNull
	private Long lastReportId;
}
