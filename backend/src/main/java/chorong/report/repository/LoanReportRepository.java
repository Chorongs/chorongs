package chorong.report.repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import chorong.product.entity.ProductStatus;
import chorong.report.entity.LoanReport;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportStatus;

/*
 * loan_report 테이블 Repository
 */
public interface LoanReportRepository extends JpaRepository<LoanReport, Long> {

	// 미처리 신고가 기준 건수 이상인 상품 번호 (메뉴 옆 '미처리 신고 상품 수', ADMIN-04)
	@Query("SELECT r.productId FROM LoanReport r WHERE r.reportStatus = :reportStatus"
			+ " GROUP BY r.productId HAVING COUNT(r) >= :minCount")
	List<Long> findProductIdsWithReports(@Param("reportStatus") ReportStatus reportStatus,
			@Param("minCount") long minCount);

	// 지금 이 상태이면서 그 신고 상태가 있는 상품 번호 (숨김 + 미처리 신고, ADMIN-05 되돌리기 미리보기)
	@Query("SELECT DISTINCT r.productId FROM LoanReport r, LoanProduct p"
			+ " WHERE r.productId = p.productId AND p.productStatus = :productStatus AND r.reportStatus = :reportStatus")
	List<Long> findProductIdsByProductStatus(@Param("productStatus") ProductStatus productStatus,
			@Param("reportStatus") ReportStatus reportStatus);

	// 고른 상품들의 신고 건수 (되돌리면 숨김이 풀리는 상품의 미처리 신고 건수, ADMIN-05 되돌리기 미리보기)
	long countByProductIdInAndReportStatus(Collection<Long> productIds, ReportStatus reportStatus);

	// 이 사람(신고 키)이 이 상품을 이미 신고했는지 (1인 1회, SUE-01, PROD-01 reported)
	boolean existsByReportKeyAndProductId(String reportKey, Long productId);

	// 한 상품의 신고 건수 (미처리 5건 이상이면 자동 숨김, SUE-01)
	long countByProductIdAndReportStatus(Long productId, ReportStatus reportStatus);

	// 한 상품의 그 결과 처리 중 가장 늦은 처리 시각, 없으면 null ('문제 없음' 뒤 유예 계산, SUE-01)
	@Query("SELECT MAX(r.handledAt) FROM LoanReport r WHERE r.productId = :productId AND r.reportResult = :reportResult")
	LocalDateTime findLastHandledAt(@Param("productId") Long productId, @Param("reportResult") ReportResult reportResult);

	/*
	 * 신고 상품 목록 한 쪽의 상품 번호 (SUE-02 GET 목록, 칩마다 조건만 다름)
	 * - hiddenOnly 1: 숨김 상품 전체 (신고가 없어도) / 0: 신고가 1건 이상 있는 상품
	 * - 미처리 건수가 minReceived 이상 maxReceived 이하 (처리 대기 1~큰 수, 처리 완료 0~0)
	 * - 정렬: 우선 확인 (미처리 불법/과장 광고 신고가 있음) 먼저 → 미처리 많은 순 → 마지막 신고 최신순 (신고 없는 상품은 맨 뒤) → 상품 번호
	 */
	@Query(value = "SELECT p.productId FROM LoanProduct p"
			+ " WHERE (:hiddenOnly = 0 OR p.productStatus = :hidden)"
			+ " AND (:hiddenOnly = 1 OR EXISTS (SELECT 1 FROM LoanReport e WHERE e.productId = p.productId))"
			+ " AND (SELECT COUNT(c) FROM LoanReport c WHERE c.productId = p.productId AND c.reportStatus = :received)"
			+ " BETWEEN :minReceived AND :maxReceived"
			+ " ORDER BY CASE WHEN EXISTS (SELECT 1 FROM LoanReport a WHERE a.productId = p.productId"
			+ " AND a.reportStatus = :received AND a.reportType = chorong.report.entity.ReportType.ILLEGAL_AD) THEN 0 ELSE 1 END,"
			+ " (SELECT COUNT(o) FROM LoanReport o WHERE o.productId = p.productId AND o.reportStatus = :received) DESC,"
			+ " (SELECT MAX(m.createdAt) FROM LoanReport m WHERE m.productId = p.productId) DESC NULLS LAST, p.productId DESC",
			countQuery = "SELECT COUNT(p) FROM LoanProduct p"
			+ " WHERE (:hiddenOnly = 0 OR p.productStatus = :hidden)"
			+ " AND (:hiddenOnly = 1 OR EXISTS (SELECT 1 FROM LoanReport e WHERE e.productId = p.productId))"
			+ " AND (SELECT COUNT(c) FROM LoanReport c WHERE c.productId = p.productId AND c.reportStatus = :received)"
			+ " BETWEEN :minReceived AND :maxReceived")
	Page<Long> findReportedProductIds(@Param("hiddenOnly") int hiddenOnly, @Param("hidden") ProductStatus hidden,
			@Param("received") ReportStatus received, @Param("minReceived") long minReceived,
			@Param("maxReceived") long maxReceived, Pageable pageable);

	// 고른 상품들의 신고 전부 (목록 한 쪽의 건수, 사유별 건수, 이전 처리 계산, SUE-02)
	List<LoanReport> findByProductIdIn(Collection<Long> productIds);

	// 한 상품의 그 상태 신고, 오래된 순 (상품 열기의 미처리 신고 목록, SUE-02)
	List<LoanReport> findByProductIdAndReportStatusOrderByReportIdAsc(Long productId, ReportStatus reportStatus);

	// 한 상품에서 이 번호까지의 그 상태 신고 건수 (처리 전에 미처리 건수 세기, SUE-02)
	long countByProductIdAndReportStatusAndReportIdLessThanEqual(Long productId, ReportStatus reportStatus,
			Long reportId);

	// 신고가 1건이라도 있는 상품인지 (신고 없는 상품을 숨길 때 메모 필수, ADMIN-11)
	boolean existsByProductId(Long productId);

	// 이 번호까지의 미처리 신고만 완료로 바꾸는 한 번의 UPDATE, 바뀐 줄 수 (그 뒤 신고는 접수로 남음, SUE-02)
	@Modifying(flushAutomatically = true, clearAutomatically = true)
	@Query("UPDATE LoanReport r SET r.reportStatus = :done, r.reportResult = :result, r.handledBy = :adminId,"
			+ " r.adminMemo = :memo, r.handledAt = :handledAt"
			+ " WHERE r.productId = :productId AND r.reportStatus = :received AND r.reportId <= :lastReportId")
	int handleReceived(@Param("productId") Long productId, @Param("lastReportId") Long lastReportId,
			@Param("received") ReportStatus received, @Param("done") ReportStatus done,
			@Param("result") ReportResult result, @Param("adminId") Long adminId, @Param("memo") String memo,
			@Param("handledAt") LocalDateTime handledAt);
}
