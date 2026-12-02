package chorong.report.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonFormat;

import chorong.product.entity.ProductStatus;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 신고 상품 목록 (SUE-02, API-39 GET 목록): 쪽 정보 + 상품별 줄
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminReportListResponseDTO {

	private List<ProductItem> products;		// 이번 쪽 상품
	private Long total;						// 전체 상품 수
	private Integer page;					// 현재 쪽 (1부터)
	private Integer size;					// 한 쪽 개수

	/** 상품 1줄 */
	@Data
	@NoArgsConstructor
	@AllArgsConstructor
	@Builder
	public static class ProductItem {
		private Long productId;
		private String productName;
		private String companyName;
		private ProductStatus productStatus;
		private Integer totalCount;					// 회원이 보낸 신고 전체 건수 (처리한 것 포함)
		private Integer receivedCount;				// 미처리 신고 건수
		private Map<ReportType, Integer> typeCounts;	// 신고 사유별 건수 (처리한 것 포함, 합 = totalCount, 0건인 사유는 없음)
		@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
		private LocalDateTime lastReportedAt;		// 마지막 신고 시각 (신고 없이 숨긴 상품은 null)
		private Boolean priority;					// 우선 확인: 미처리 중 불법/과장 광고 1건 이상
		private ReportResult lastResult;			// 이전 처리 결과 (가장 최근 처리, 없으면 null)
		@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
		private LocalDateTime lastHandledAt;		// 이전 처리 시각
		private Integer graceDaysLeft;				// 유예 남은 일수 (올림, 유예 중이 아니면 null)
	}
}
