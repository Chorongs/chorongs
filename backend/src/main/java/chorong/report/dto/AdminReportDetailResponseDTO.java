package chorong.report.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonFormat;

import chorong.product.entity.ProductStatus;
import chorong.product.entity.Source;
import chorong.report.entity.ReportType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 신고 상품 열기 (SUE-02, API-39 GET 상품): 상품 현재 값 + 미처리 신고 목록 (오래된 순)
 * 신고자는 회원 번호만 (이름, 이메일 없음), 탈퇴 회원은 memberId null
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminReportDetailResponseDTO {

	private Long productId;
	private String productName;
	private String companyName;
	private ProductStatus productStatus;
	private BigDecimal rateMin;
	private BigDecimal rateMax;
	private Long limitAmount;			// 최대 한도 (만원)
	private Integer termMax;			// 최대 기간 (개월)
	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime discloseEnd;	// 공시 종료일
	private Source source;				// KINFA, FSS
	private List<ReportItem> reports;	// 미처리 신고 (오래된 순, 마지막 줄 번호 = 처리할 때 lastReportId)

	/** 신고 1건 */
	@Data
	@NoArgsConstructor
	@AllArgsConstructor
	@Builder
	public static class ReportItem {
		private Long reportId;
		private ReportType reportType;
		private String content;				// 기타 내용 (기타가 아니면 null)
		@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
		private LocalDateTime createdAt;
		private Long memberId;				// 신고한 회원 번호, 탈퇴 회원은 null
	}
}
