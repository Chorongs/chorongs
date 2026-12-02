package chorong.admin.repository;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import chorong.admin.entity.Admin;
import chorong.admin.entity.AdminRole;
import chorong.admin.entity.AdminStatus;

/*
 * admin 테이블 Repository (다른 기능도 이것을 가져다 씀)
 * findById 등 기본 메서드는 JpaRepository가 만들어 줌
 */
public interface AdminRepository extends JpaRepository<Admin, Long> {

	// 이메일로 관리자 찾기 (탈퇴, 해제한 관리자는 이메일이 비어 있어 안 찾아짐)
	Optional<Admin> findByAdminEmail(String adminEmail);

	// 상태별 인원 (정상 관리자 0명 = 첫 가입자 ADMIN-07, 승인 대기 개수 ADMIN-04)
	long countByAdminStatus(AdminStatus adminStatus);

	// 상태 + 역할 인원 (마지막 정상 승인권자 보호, ADMIN-08, 09)
	long countByAdminStatusAndAdminRole(AdminStatus adminStatus, AdminRole adminRole);

	// 관리자 목록 (승인 대기, 정상 / 탈퇴는 안 보임, ADMIN-08)
	List<Admin> findByAdminStatusInOrderByAdminIdAsc(Collection<AdminStatus> adminStatuses);

	// 신청한 지 오래된 승인 대기 (14일 정리, BAT-03)
	List<Admin> findByAdminStatusAndRequestedAtBefore(AdminStatus adminStatus, LocalDateTime time);

	// admin 테이블 쓰기 잠금 (트랜잭션 끝까지, 읽기는 안 막음): 첫 가입자 판단 + 저장, 마지막 승인권자 확인 + 변경,
	// 승인, 거절의 상태 확인 + 처리를 한 번에 (B9, B16)
	@Modifying
	@Query(value = "LOCK TABLE admin IN EXCLUSIVE MODE", nativeQuery = true)
	void lockTable();

	/*
	 * 관리자 활동 기록 (승인권자 화면): 이미 남는 기록 4곳을 한 줄씩 모음 (새 테이블 없음)
	 * - 반영 이력 중 관리자가 한 것: 반영, 되돌리기, 숨기기, 다시 보이기 (다시 게시도 SHOW, 메모로 구분) / 자동 작업(admin_id null)은 뺌
	 * - 신고 처리: 같은 관리자, 같은 시각, 같은 상품, 같은 결과를 한 줄로 (처리한 신고 수)
	 * - 자동 판매 종료 확인: 같은 관리자, 같은 시각, 같은 결과를 한 줄로 (상품 수: 같은 상품의 기록이 여러 줄이어도 1)
	 * - 가입 승인: 승인한 사람 기준 (첫 관리자 자동 승인은 승인한 사람이 없어 뺌)
	 * 칸: acted_at, admin_id, activity_type, history_id, product_id, result_code, item_count, target_admin_id, memo
	 */
	String ACTIVITY_UNION = "SELECT h.updated_at AS acted_at, h.admin_id AS admin_id, h.action_type AS activity_type,"
			+ " h.history_id AS history_id, CAST(NULL AS NUMBER) AS product_id, CAST(NULL AS VARCHAR2(10)) AS result_code,"
			+ " h.added_count + h.changed_count + h.removed_count AS item_count, CAST(NULL AS NUMBER) AS target_admin_id,"
			+ " h.memo AS memo"
			+ " FROM product_update_history h WHERE h.admin_id IS NOT NULL"
			+ " UNION ALL SELECT r.handled_at, r.handled_by, 'REPORT', NULL, r.product_id, r.report_result, COUNT(*), NULL,"
			+ " MAX(r.admin_memo)"
			+ " FROM loan_report r WHERE r.handled_by IS NOT NULL"
			+ " GROUP BY r.handled_at, r.handled_by, r.product_id, r.report_result"
			+ " UNION ALL SELECT s.checked_at, s.checked_by, 'AUTO_CLOSE_CHECK', NULL, NULL, s.check_result,"
			+ " COUNT(DISTINCT s.product_id), NULL, NULL"
			+ " FROM product_snapshot s WHERE s.checked_by IS NOT NULL GROUP BY s.checked_at, s.checked_by, s.check_result"
			+ " UNION ALL SELECT a.approved_at, a.approved_by, 'APPROVE', NULL, NULL, a.admin_role, 1, a.admin_id, NULL"
			+ " FROM admin a WHERE a.approved_by IS NOT NULL";
	String ACTIVITY_FILTER = " WHERE (:type IS NULL OR x.activity_type = :type)";

	// 활동 기록 한 쪽 (최신순, type이 null이면 전체): 칸 순서는 ACTIVITY_UNION과 같음
	// 시각, 이력 번호, 상품 번호가 같은 줄(같은 초의 확인, 승인)은 종류, 관리자, 대상, 결과 순으로 정해 쪽이 바뀌어도 같은 순서
	@Query(value = "SELECT * FROM (" + ACTIVITY_UNION + ") x" + ACTIVITY_FILTER
			+ " ORDER BY x.acted_at DESC, x.history_id DESC NULLS LAST, x.product_id DESC NULLS LAST,"
			+ " x.activity_type, x.admin_id, x.target_admin_id DESC NULLS LAST, x.result_code"
			+ " OFFSET :offset ROWS FETCH NEXT :size ROWS ONLY", nativeQuery = true)
	List<Object[]> findActivities(@Param("type") String type, @Param("offset") long offset, @Param("size") int size);

	@Query(value = "SELECT COUNT(*) FROM (" + ACTIVITY_UNION + ") x" + ACTIVITY_FILTER, nativeQuery = true)
	long countActivities(@Param("type") String type);
}
