package chorong.product.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import org.springframework.web.util.HtmlUtils;

import com.fasterxml.jackson.annotation.JsonFormat;

import chorong.product.dto.ProductSummaryDTO.TagItem;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.LoanType;
import chorong.product.entity.ProductRate;
import chorong.product.entity.ProductStatus;
import chorong.product.entity.RateSource;
import chorong.product.entity.Source;
import chorong.product.entity.Tag;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import tools.jackson.core.JacksonException;
import tools.jackson.core.json.JsonReadFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/*
 * 상품 상세 응답 (PROD-01, 비교용 COM-01 공통)
 * ProductSummaryDTO 칸을 같은 높이로 펼침 (product로 감싸지 않음)
 * 숨김(HIDDEN) 상품은 productId, companyName, productName, productStatus만 채움
 * (나머지 null, tags, features, bandRates는 빈 목록, grouped, reported는 false)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProductDetailResponseDTO {

	// ---- ProductSummaryDTO 칸 ----
	private Long productId;
	private String companyName;
	private String productName;
	private List<TagItem> tags;
	private BigDecimal rateMin;
	private BigDecimal rateMax;
	private Long limitAmount;
	private Integer termMax;
	private List<String> features;
	private ProductStatus productStatus;

	// ---- 상세 칸 ----
	private LoanType loanType;
	private Source source;					// KINFA 서민금융진흥원, FSS 금융감독원
	private Boolean grouped;				// 신협 묶음이면 true
	private BigDecimal prepayFeeMax;		// 0 = 없음, 숫자 = 최대 %, null = 정보 없음
	private String incomeNote;				// 소득 조건 원문
	private String extraCond;
	private String targetDetail;
	private Integer ageMin;
	private Integer ageMax;
	private Integer creditMin;
	private Integer creditMax;
	private ApplyInfo applyInfo;
	private List<BandRateItem> bandRates;	// 신용 구간별 금리 (금감원 개인신용, 개인사업자만 5개, 그 밖은 빈 목록)

	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime baseDate;

	private Boolean reported;				// 내가 신고했는지 (비회원, 숨김 상품은 false)

	@Data
	@NoArgsConstructor
	@AllArgsConstructor
	public static class ApplyInfo {
		private String applyMethod;			// 신청 방법 (서민만)
		private String contact;				// 연락처 (서민만)
		private String siteUrl;				// 사이트 (서민만)
		private String joinWay;				// 가입 방법 (금감원만)
	}

	@Data
	@NoArgsConstructor
	@AllArgsConstructor
	public static class BandRateItem {
		private String creditBand;			// BAND1 ~ BAND5
		private BigDecimal rateMin;
		private BigDecimal rateMax;
		private RateSource rateSource;		// DISCLOSED 공시, ESTIMATED 추정
	}

	// 구간 -> product_rate.rate_key (BAND5는 네 칸의 최저~최고)
	private static final String[] BAND_NAMES = { "BAND1", "BAND2", "BAND3", "BAND4", "BAND5" };
	private static final List<List<String>> BAND_RATE_KEYS = List.of(
			List.of("1"), List.of("4"), List.of("5"), List.of("6"), List.of("10", "11", "12", "13"));

	// 상품 + 태그 목록 + 신용 구간 금리 목록(rate_kind CREDIT) -> 상세 응답
	public static ProductDetailResponseDTO from(LoanProduct product, List<Tag> tags, List<ProductRate> creditRates) {
		ProductSummaryDTO summary = ProductSummaryDTO.from(product, tags);

		ProductDetailResponseDTO dto = new ProductDetailResponseDTO();
		dto.setProductId(summary.getProductId());
		dto.setCompanyName(summary.getCompanyName());
		dto.setProductName(summary.getProductName());
		dto.setTags(summary.getTags());
		dto.setRateMin(summary.getRateMin());
		dto.setRateMax(summary.getRateMax());
		dto.setLimitAmount(summary.getLimitAmount());
		dto.setTermMax(summary.getTermMax());
		dto.setFeatures(summary.getFeatures());
		dto.setProductStatus(summary.getProductStatus());
		dto.setBandRates(new ArrayList<>());
		dto.setGrouped(false);
		dto.setReported(false);

		if (product.getProductStatus() == ProductStatus.HIDDEN) {
			return dto;
		}

		boolean grouped = product.getSourceCode() != null && product.getSourceCode().startsWith("032000");
		dto.setLoanType(product.getLoanType());
		dto.setSource(product.getSource());
		dto.setGrouped(grouped);
		dto.setPrepayFeeMax(product.getPrepayFeeMax());
		dto.setIncomeNote(product.getIncomeNote());
		dto.setExtraCond(product.getExtraCond());
		dto.setTargetDetail(product.getTargetDetail());
		dto.setAgeMin(product.getAgeMin());
		dto.setAgeMax(product.getAgeMax());
		dto.setCreditMin(product.getCreditMin());
		dto.setCreditMax(product.getCreditMax());
		dto.setBaseDate(product.getBaseDate());

		dto.setApplyInfo(toApplyInfo(product.getSource(), product.getRawJson()));

		boolean bandTarget = product.getSource() == Source.FSS
				&& (product.getLoanType() == LoanType.CREDIT || product.getLoanType() == LoanType.BIZ)
				&& !grouped;
		if (bandTarget) {
			dto.setBandRates(toBandRates(creditRates));
		}
		return dto;
	}

	// raw_json은 FastAPI가 Python json.dumps로 저장해 빈 숫자가 NaN 글자로 들어갈 수 있어 NaN도 읽음
	private static final JsonMapper RAW_JSON_READER = JsonMapper.builder()
			.enable(JsonReadFeature.ALLOW_NON_NUMERIC_NUMBERS)
			.build();

	// PROD-01 처리 순서 5: raw_json(원본 API 한 행) → 신청 정보
	// 서민: jnmthd 신청방법, cnpl 상담 문의처, rltsite 관련 사이트 (서민금융진흥원 데이터 사전) / 금감원: base.join_way 가입 방법
	// 값이 없거나 읽을 수 없으면 그 칸은 null → 화면은 그 줄을 그리지 않음. raw_json이 깨졌으면 모든 칸 null
	static ApplyInfo toApplyInfo(Source source, String rawJson) {
		ApplyInfo info = new ApplyInfo();
		if (rawJson == null || rawJson.isBlank()) {
			return info;
		}
		JsonNode raw;
		try {
			raw = RAW_JSON_READER.readTree(rawJson);
		} catch (JacksonException e) {
			return info;
		}
		if (source == Source.KINFA) {
			info.setApplyMethod(rawText(raw.path("jnmthd")));
			info.setContact(rawText(raw.path("cnpl")));
			info.setSiteUrl(rawText(raw.path("rltsite")));
		} else if (source == Source.FSS) {
			String joinWay = rawText(raw.path("base").path("join_way"));
			// '영업점,인터넷,스마트폰' → '영업점, 인터넷, 스마트폰' (읽기 쉽게 쉼표 뒤 한 칸)
			info.setJoinWay(joinWay == null ? null : String.join(", ", joinWay.split("\\s*,\\s*")));
		}
		return info;
	}

	// 원본 글 칸: HTML 문자(&#40; 등)를 되돌리고 앞뒤 공백 제거, 글자가 아니거나 빈 값, '-'는 null (FastAPI clean.to_text와 같은 기준)
	private static String rawText(JsonNode node) {
		if (!node.isString()) {
			return null;
		}
		String text = HtmlUtils.htmlUnescape(node.stringValue()).strip();
		return text.isEmpty() || "-".equals(text) ? null : text;
	}

	// BAND1~5 순서로 5개. 행이 없는 구간은 값을 null로 둠, BAND5는 있는 칸만으로 최저~최고, 하나라도 ESTIMATED면 ESTIMATED
	private static List<BandRateItem> toBandRates(List<ProductRate> creditRates) {
		List<BandRateItem> items = new ArrayList<>();
		for (int i = 0; i < BAND_NAMES.length; i++) {
			BigDecimal min = null;
			BigDecimal max = null;
			RateSource source = null;
			for (ProductRate rate : creditRates) {
				if (!BAND_RATE_KEYS.get(i).contains(rate.getRateKey())) {
					continue;
				}
				if (rate.getRateMin() != null && (min == null || rate.getRateMin().compareTo(min) < 0)) {
					min = rate.getRateMin();
				}
				if (rate.getRateMax() != null && (max == null || rate.getRateMax().compareTo(max) > 0)) {
					max = rate.getRateMax();
				}
				if (source != RateSource.ESTIMATED) {
					source = rate.getRateSource();
				}
			}
			items.add(new BandRateItem(BAND_NAMES[i], min, max, source));
		}
		return items;
	}
}
