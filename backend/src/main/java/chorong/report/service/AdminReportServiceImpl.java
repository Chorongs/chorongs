package chorong.report.service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import chorong.admin.service.AdminProductService;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.common.util.CsvUtil;
import chorong.member.entity.Member;
import chorong.member.repository.MemberRepository;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import chorong.product.repository.LoanProductRepository;
import chorong.report.dto.AdminReportDetailResponseDTO;
import chorong.report.dto.AdminReportListResponseDTO;
import chorong.report.dto.ReportHandleRequestDTO;
import chorong.report.entity.LoanReport;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportStatus;
import chorong.report.entity.ReportType;
import chorong.report.repository.LoanReportRepository;

/*
 * 신고 상품 처리 (SUE-02): 목록, 상품 열기, 처리
 * 처리는 상품 행을 잠근 뒤 미처리 건수 세기 → 그 번호까지 완료로 바꾸는 한 번의 UPDATE → 상태 바꾸기 (B9, B16)
 * 두 관리자가 같은 상품을 동시에 처리하면 뒤 요청은 잠금을 기다린 뒤 미처리 신고가 0건이라 409 (다른 상품의 변경과는 상관없음)
 */
@Service
public class AdminReportServiceImpl implements AdminReportService {

	private static final int PAGE_SIZE = 20;				// 목록 한 쪽 (공통 기본 20)
	private static final long NO_MAX = Long.MAX_VALUE;		// 미처리 건수 상한 없음
	private static final long MINUTES_PER_DAY = 24 * 60;
	static final int MEMO_MAX = 100;						// 처리 메모 최대 글자 수

	// CSV 글 (화면 constants/options.js의 상태, 신고 사유, 처리 결과 이름과 같게). 사유는 화면 순서대로
	private static final Map<ProductStatus, String> STATUS_LABEL = Map.of(
			ProductStatus.ON, "게시 중", ProductStatus.HIDDEN, "숨김", ProductStatus.CLOSED, "판매 종료");
	private static final Map<ReportType, String> TYPE_LABEL = typeLabels();
	private static final Map<ReportResult, String> RESULT_LABEL = Map.of(
			ReportResult.OK, "문제 없음", ReportResult.FIX, "정보 오류", ReportResult.CLOSE, "판매 종료 의심");

	private final LoanReportRepository loanReportRepository;
	private final LoanProductRepository loanProductRepository;
	private final MemberRepository memberRepository;
	private final AdminProductService adminProductService;
	private final int graceDays;	// '문제 없음' 처리 뒤 자동 숨김을 건너뛰는 날 수 (report.grace-days)

	public AdminReportServiceImpl(LoanReportRepository loanReportRepository,
			LoanProductRepository loanProductRepository, MemberRepository memberRepository,
			AdminProductService adminProductService, @Value("${report.grace-days}") int graceDays) {
		this.loanReportRepository = loanReportRepository;
		this.loanProductRepository = loanProductRepository;
		this.memberRepository = memberRepository;
		this.adminProductService = adminProductService;
		this.graceDays = graceDays;
	}

	@Override
	@Transactional(readOnly = true)
	public AdminReportListResponseDTO getReports(String filter, int page) {
		if (page < 1) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		Page<Long> ids = findProductIds(filter, PageRequest.of(page - 1, PAGE_SIZE));
		return AdminReportListResponseDTO.builder()
				.products(toItems(ids.getContent()))
				.total(ids.getTotalElements())
				.page(page)
				.size(PAGE_SIZE)
				.build();
	}

	@Override
	@Transactional(readOnly = true)
	public String exportReports(String filter) {
		List<List<Object>> rows = toItems(findProductIds(filter, PageRequest.of(0, CsvUtil.MAX_ROWS)).getContent()).stream()
				.map(item -> List.<Object>of(
						item.getProductName() == null ? "" : item.getProductName(),
						item.getCompanyName() == null ? "" : item.getCompanyName(),
						item.getProductStatus() == null ? "" : STATUS_LABEL.getOrDefault(item.getProductStatus(), CsvUtil.UNKNOWN_LABEL),
						item.getTotalCount(),
						item.getReceivedCount(),
						typeCountsText(item.getTypeCounts()),
						Boolean.TRUE.equals(item.getPriority()) ? "우선 확인" : "",
						item.getLastReportedAt() == null ? "" : item.getLastReportedAt().format(CsvUtil.TIME),
						item.getLastResult() == null ? "" : RESULT_LABEL.getOrDefault(item.getLastResult(), CsvUtil.UNKNOWN_LABEL),
						item.getLastHandledAt() == null ? "" : item.getLastHandledAt().format(CsvUtil.TIME),
						item.getGraceDaysLeft() == null ? "" : item.getGraceDaysLeft() + "일"))
				.toList();
		return CsvUtil.document(List.of("상품명", "기관", "상태", "신고 수", "미처리", "사유별 건수", "우선 확인",
				"마지막 신고", "이전 처리", "이전 처리 시각", "유예 남은 날"), rows);
	}

	// 사유별 건수 글: '금리 오류 3, 한도 오류 1' (사유 순서대로, 화면 글과 같게)
	private static String typeCountsText(Map<ReportType, Long> typeCounts) {
		return TYPE_LABEL.entrySet().stream()
				.filter(e -> typeCounts.getOrDefault(e.getKey(), 0L) > 0)
				.map(e -> e.getValue() + " " + typeCounts.get(e.getKey()))
				.collect(Collectors.joining(", "));
	}

	// 칩마다 조건으로 상품 번호 한 쪽: 처리 대기 = 미처리 1건 이상 (기본) / 처리 완료 = 미처리 0건 / 숨김 중 = 숨김 상품 전체
	private Page<Long> findProductIds(String filter, PageRequest pageRequest) {
		String chip = filter == null ? "OPEN" : filter;
		int hiddenOnly = 0;
		long minReceived;
		long maxReceived = NO_MAX;
		switch (chip) {
			case "OPEN" -> minReceived = 1;
			case "DONE" -> {
				minReceived = 0;
				maxReceived = 0;
			}
			case "HIDDEN" -> {
				hiddenOnly = 1;
				minReceived = 0;
			}
			default -> throw new BusinessException(ErrorCode.INVALID_INPUT);	// 모르는 칩 400
		}
		return loanReportRepository.findReportedProductIds(hiddenOnly, ProductStatus.HIDDEN,
				ReportStatus.RECEIVED, minReceived, maxReceived, pageRequest);
	}

	// 고른 상품과 그 상품들의 신고를 한 번에 조회해 줄마다 계산 (상품 번호 순서 그대로)
	// 번호는 1,000개씩 나눠 조회 (CSV는 최대 5,000줄, 오라클 IN 제한)
	private List<AdminReportListResponseDTO.ProductItem> toItems(List<Long> pageIds) {
		Map<Long, LoanProduct> products = CsvUtil.findInChunks(pageIds, loanProductRepository::findAllById).stream()
				.collect(Collectors.toMap(LoanProduct::getProductId, Function.identity()));
		Map<Long, List<LoanReport>> reports = CsvUtil.findInChunks(pageIds, loanReportRepository::findByProductIdIn)
				.stream()
				.collect(Collectors.groupingBy(LoanReport::getProductId));
		LocalDateTime now = LocalDateTime.now();
		return pageIds.stream()
				.filter(products::containsKey)
				.map(id -> toItem(products.get(id), reports.getOrDefault(id, List.of()), now))
				.toList();
	}

	@Override
	@Transactional(readOnly = true)
	public AdminReportDetailResponseDTO getReport(Long productId) {
		LoanProduct product = loanProductRepository.findById(productId)
				.orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
		List<LoanReport> received = loanReportRepository
				.findByProductIdAndReportStatusOrderByReportIdAsc(productId, ReportStatus.RECEIVED);

		// 신고자는 회원 번호만, 탈퇴 회원(정상이 아님)은 null
		Set<Long> activeMembers = memberRepository
				.findAllById(received.stream().map(LoanReport::getMemberId).distinct().toList()).stream()
				.filter(m -> m.getMemberStatus() == ReportService.MEMBER_ACTIVE)
				.map(Member::getMemberId)
				.collect(Collectors.toSet());
		List<AdminReportDetailResponseDTO.ReportItem> items = received.stream()
				.map(r -> AdminReportDetailResponseDTO.ReportItem.builder()
						.reportId(r.getReportId())
						.reportType(r.getReportType())
						.content(r.getContent())
						.createdAt(r.getCreatedAt())
						.memberId(activeMembers.contains(r.getMemberId()) ? r.getMemberId() : null)
						.build())
				.toList();

		return AdminReportDetailResponseDTO.builder()
				.productId(product.getProductId())
				.productName(product.getProductName())
				.companyName(product.getCompanyName())
				.productStatus(product.getProductStatus())
				.rateMin(product.getRateMin())
				.rateMax(product.getRateMax())
				.limitAmount(product.getLimitAmount())
				.termMax(product.getTermMax())
				.discloseEnd(product.getDiscloseEnd())
				.source(product.getSource())
				.reports(items)
				.build();
	}

	@Override
	@Transactional
	public void handleReport(Long adminId, Long productId, ReportHandleRequestDTO request) {
		// 정보 수정(FIX)은 숨김 유지 여부 필수 (B2)
		if (request.getResult() == ReportResult.FIX && request.getKeepHidden() == null) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		// 메모: 앞뒤 공백을 지운 뒤 100자 이하 (공백만이면 없음)
		String memo = request.getMemo() == null || request.getMemo().isBlank() ? null : request.getMemo().strip();
		if (memo != null && memo.length() > MEMO_MAX) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}

		// 상품 행 잠금 (같은 상품의 신고 저장, 다른 관리자의 처리는 끝날 때까지 기다림, 없으면 404)
		LoanProduct product = loanProductRepository.findLockedByProductId(productId)
				.orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
		ProductStatus current = product.getProductStatus();

		// 3. lastReportId까지의 미처리 신고만 완료: 처리할 신고가 없거나, 바뀐 줄 수가 센 건수보다 적으면 409 (전부 되돌림)
		long expected = loanReportRepository.countByProductIdAndReportStatusAndReportIdLessThanEqual(
				productId, ReportStatus.RECEIVED, request.getLastReportId());
		if (expected == 0) {
			throw new BusinessException(ErrorCode.CONFLICT, AdminProductService.MSG_ALREADY_DONE);
		}
		int done = loanReportRepository.handleReceived(productId, request.getLastReportId(), ReportStatus.RECEIVED,
				ReportStatus.DONE, request.getResult(), adminId, memo, LocalDateTime.now());
		if (done < expected) {
			throw new BusinessException(ErrorCode.CONFLICT, AdminProductService.MSG_ALREADY_DONE);
		}

		// 2, 4, 5. 결과에 따라 상태 바꾸기 (바뀔 때만 이력 + 변경 기록 + 캐시 비우기)
		ProductStatus target = targetStatus(request, current);
		if (target != current && !adminProductService.changeStatus(productId, current, target, adminId, memo)) {
			throw new BusinessException(ErrorCode.CONFLICT, AdminProductService.MSG_ALREADY_DONE);
		}
	}

	/**
	 * 처리 결과 → 상품 상태: 문제 없음 = 게시 / 정보 오류 = 숨김 유지면 숨김, 아니면 게시 / 판매 종료 의심 = 숨김
	 * 판매 종료(CLOSED) 상품은 결과와 상관없이 그대로 (신고만 완료)
	 */
	static ProductStatus targetStatus(ReportHandleRequestDTO request, ProductStatus current) {
		if (current == ProductStatus.CLOSED) {
			return ProductStatus.CLOSED;
		}
		return switch (request.getResult()) {
			case OK -> ProductStatus.ON;
			case FIX -> Boolean.TRUE.equals(request.getKeepHidden()) ? ProductStatus.HIDDEN : ProductStatus.ON;
			case CLOSE -> ProductStatus.HIDDEN;
		};
	}

	// 목록 1줄: 전체 신고 수, 미처리 건수, 사유별 건수 (처리한 것 포함, 합 = 전체 신고 수), 마지막 신고, 우선 확인 (미처리 기준), 이전 처리, 유예 남은 일수
	private AdminReportListResponseDTO.ProductItem toItem(LoanProduct product, List<LoanReport> reports,
			LocalDateTime now) {
		List<LoanReport> received = reports.stream()
				.filter(r -> r.getReportStatus() == ReportStatus.RECEIVED)
				.toList();
		Map<ReportType, Long> typeCounts = reports.stream()
				.collect(Collectors.groupingBy(LoanReport::getReportType, () -> new EnumMap<>(ReportType.class),
						Collectors.counting()));
		LoanReport lastHandled = reports.stream()
				.filter(r -> r.getHandledAt() != null)
				.max(Comparator.comparing(LoanReport::getHandledAt))
				.orElse(null);
		LocalDateTime lastOk = reports.stream()
				.filter(r -> r.getReportResult() == ReportResult.OK && r.getHandledAt() != null)
				.map(LoanReport::getHandledAt)
				.max(Comparator.naturalOrder())
				.orElse(null);

		return AdminReportListResponseDTO.ProductItem.builder()
				.productId(product.getProductId())
				.productName(product.getProductName())
				.companyName(product.getCompanyName())
				.productStatus(product.getProductStatus())
				.totalCount((long) reports.size())
				.receivedCount((long) received.size())
				.typeCounts(Map.copyOf(typeCounts))
				.lastReportedAt(reports.stream().map(LoanReport::getCreatedAt).filter(Objects::nonNull)
						.max(Comparator.naturalOrder()).orElse(null))
				.priority(received.stream().anyMatch(r -> r.getReportType() == ReportType.ILLEGAL_AD))
				.lastResult(lastHandled == null ? null : lastHandled.getReportResult())
				.lastHandledAt(lastHandled == null ? null : lastHandled.getHandledAt())
				.graceDaysLeft(graceDaysLeft(lastOk, now))
				.build();
	}

	private static Map<ReportType, String> typeLabels() {
		Map<ReportType, String> labels = new EnumMap<>(ReportType.class);	// EnumMap은 enum 순서 = 화면 사유 순서
		labels.put(ReportType.RATE_ERROR, "금리 오류");
		labels.put(ReportType.LIMIT_ERROR, "한도 오류");
		labels.put(ReportType.DISCONTINUED, "판매 종료");
		labels.put(ReportType.CONDITION, "조건 불일치");
		labels.put(ReportType.ILLEGAL_AD, "불법/과장 광고");
		labels.put(ReportType.ETC, "기타");
		return labels;
	}

	// 유예 남은 일수: '문제 없음' 처리 + graceDays일까지 남은 시간을 일 단위로 올림 (끝났거나 없으면 null)
	Integer graceDaysLeft(LocalDateTime lastOk, LocalDateTime now) {
		if (lastOk == null) {
			return null;
		}
		long minutes = Duration.between(now, lastOk.plusDays(graceDays)).toMinutes();
		if (minutes <= 0) {
			return null;
		}
		return (int) ((minutes + MINUTES_PER_DAY - 1) / MINUTES_PER_DAY);
	}
}
