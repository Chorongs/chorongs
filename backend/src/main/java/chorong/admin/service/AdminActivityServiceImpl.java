package chorong.admin.service;

import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import chorong.admin.dto.AdminActivityResponseDTO;
import chorong.admin.entity.ActionType;
import chorong.admin.entity.Admin;
import chorong.admin.repository.AdminRepository;
import chorong.common.dto.PageInfo;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.common.util.CsvUtil;
import chorong.product.entity.LoanProduct;
import chorong.product.repository.LoanProductRepository;
import chorong.report.service.AdminReportServiceImpl;
import lombok.RequiredArgsConstructor;

/*
 * 관리자 활동 기록: AdminRepository.findActivities (기록 4곳 UNION ALL) 한 쪽 + 이름은 한 번에 조회
 * CSV는 화면과 같은 칸을 한글 글자로 (엑셀에서 바로 읽게)
 */
@Service
@RequiredArgsConstructor
public class AdminActivityServiceImpl implements AdminActivityService {

	private static final int PAGE_SIZE = 20;		// 한 쪽 (공통 기본 20)

	// 활동 종류 → CSV 글 (화면 constants/options.js ADMIN_ACTIVITY_TYPE_LABEL과 같게). 이 목록에 없는 type은 400
	// (첫 상품 게시 INIT은 처리자가 없어 활동 기록에 나오지 않으므로 없음). 반영 이력 종류 글은 반영 이력 CSV와 같은 표
	private static final Map<String, String> TYPE_LABEL = Map.of(
			"PUBLISH", historyLabel(ActionType.PUBLISH), "ROLLBACK", historyLabel(ActionType.ROLLBACK),
			"HIDE", historyLabel(ActionType.HIDE), "SHOW", historyLabel(ActionType.SHOW),
			"REPORT", "신고 처리", "AUTO_CLOSE_CHECK", "자동 판매 종료 확인", "APPROVE", "가입 승인");

	// 결과 코드 → CSV 글 (신고 처리는 신고 상품 목록 CSV와 같은 표, 자동 판매 종료 확인, 가입 승인 역할)
	private static final Map<String, String> RESULT_LABEL = resultLabels();

	private final AdminRepository adminRepository;
	private final LoanProductRepository loanProductRepository;

	@Override
	@Transactional(readOnly = true)
	public PageInfo<AdminActivityResponseDTO> getActivities(String type, int page) {
		checkType(type);
		if (page < 1) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		List<AdminActivityResponseDTO> list = toResponses(
				adminRepository.findActivities(type, (long) (page - 1) * PAGE_SIZE, PAGE_SIZE));
		return new PageInfo<>(list, adminRepository.countActivities(type), page, PAGE_SIZE);
	}

	@Override
	@Transactional(readOnly = true)
	public String exportActivities(String type) {
		checkType(type);
		List<List<Object>> rows = toResponses(adminRepository.findActivities(type, 0, CsvUtil.MAX_ROWS)).stream()
				.map(a -> List.<Object>of(
						a.getActedAt() == null ? "" : a.getActedAt().format(CsvUtil.TIME),
						a.getAdminName() == null ? CsvUtil.REMOVED_ADMIN : a.getAdminName(),
						a.getActivityType() == null ? "" : TYPE_LABEL.getOrDefault(a.getActivityType(), CsvUtil.UNKNOWN_LABEL),
						targetText(a),
						a.getResultCode() == null ? "" : RESULT_LABEL.getOrDefault(a.getResultCode(), CsvUtil.UNKNOWN_LABEL),
						a.getItemCount() == null ? "" : a.getItemCount(),
						a.getMemo() == null ? "" : a.getMemo()))
				.toList();
		return CsvUtil.document(List.of("시각", "누가", "무엇", "대상", "결과", "건수", "메모"), rows);
	}

	private static String historyLabel(ActionType actionType) {
		return AdminCatalogServiceImpl.ACTION_LABEL.get(actionType);
	}

	private static Map<String, String> resultLabels() {
		Map<String, String> labels = new HashMap<>(
				Map.of("KEEP", "판매 종료 유지", "REOPEN", "다시 게시", "APPROVER", "승인권자", "MANAGER", "관리자"));
		AdminReportServiceImpl.RESULT_LABEL.forEach((result, label) -> labels.put(result.name(), label));
		return Map.copyOf(labels);
	}

	private static void checkType(String type) {
		if (type != null && !TYPE_LABEL.containsKey(type)) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
	}

	// 대상 글: 반영 이력은 버전, 신고 처리는 상품명, 가입 승인은 승인받은 관리자
	private static String targetText(AdminActivityResponseDTO a) {
		if (a.getHistoryId() != null) {
			return "v" + a.getHistoryId();
		}
		if (a.getProductId() != null) {
			return a.getProductName() == null ? "" : a.getProductName();
		}
		if (a.getTargetAdminId() != null) {
			return a.getTargetAdminName() == null ? CsvUtil.REMOVED_ADMIN : a.getTargetAdminName();
		}
		return "";
	}

	// 조회 줄 (칸 순서는 AdminRepository.ACTIVITY_UNION) → 응답 + 관리자, 상품 이름 (탈퇴한 관리자는 이름 null)
	// 이름은 번호를 1,000개씩 나눠 한 번에 조회 (CSV는 최대 5,000줄, 오라클 IN 제한)
	private List<AdminActivityResponseDTO> toResponses(List<Object[]> rows) {
		List<Long> adminIds = rows.stream().flatMap(r -> Stream.of(toLong(r[1]), toLong(r[7])))
				.filter(Objects::nonNull).distinct().toList();
		Map<Long, String> adminNames = CsvUtil.findInChunks(adminIds, adminRepository::findAllById).stream()
				.filter(a -> a.getAdminName() != null)
				.collect(Collectors.toMap(Admin::getAdminId, Admin::getAdminName));
		List<Long> productIds = rows.stream().map(r -> toLong(r[4])).filter(Objects::nonNull).distinct().toList();
		Map<Long, LoanProduct> products = CsvUtil.findInChunks(productIds, loanProductRepository::findAllById).stream()
				.collect(Collectors.toMap(LoanProduct::getProductId, Function.identity()));

		return rows.stream().map(r -> {
			Long productId = toLong(r[4]);
			LoanProduct product = productId == null ? null : products.get(productId);
			Long count = toLong(r[6]);
			return AdminActivityResponseDTO.builder()
					.actedAt(toDateTime(r[0]))
					.adminId(toLong(r[1]))
					.adminName(adminNames.get(toLong(r[1])))
					.activityType(r[2] == null ? null : r[2].toString().trim())
					.historyId(toLong(r[3]))
					.productId(productId)
					.productName(product == null ? null : product.getProductName())
					.resultCode(r[5] == null ? null : r[5].toString().trim())
					.itemCount(count == null ? null : count.intValue())
					.targetAdminId(toLong(r[7]))
					.targetAdminName(adminNames.get(toLong(r[7])))
					.memo(r[8] == null ? null : r[8].toString())
					.build();
		}).toList();
	}

	// 오라클 숫자(BigDecimal 등) → Long
	static Long toLong(Object value) {
		return value instanceof Number number ? number.longValue() : null;
	}

	// 오라클 DATE (드라이버에 따라 Timestamp 또는 LocalDateTime) → LocalDateTime
	static LocalDateTime toDateTime(Object value) {
		if (value instanceof LocalDateTime dateTime) {
			return dateTime;
		}
		return value instanceof Timestamp timestamp ? timestamp.toLocalDateTime() : null;
	}
}
