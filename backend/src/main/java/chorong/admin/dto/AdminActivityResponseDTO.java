package chorong.admin.dto;

import java.time.LocalDateTime;

import com.fasterxml.jackson.annotation.JsonFormat;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 관리자 활동 기록 1줄 (승인권자 화면, GET /api/admin/admins/activities)
 * activityType: PUBLISH 반영, ROLLBACK 되돌리기, HIDE 숨기기, SHOW 다시 보이기 (다시 게시도 이것, 메모로 구분),
 *   REPORT 신고 처리, AUTO_CLOSE_CHECK 자동 판매 종료 확인, APPROVE 가입 승인
 * 누가: adminName null = 탈퇴한 관리자 / 대상: 신고 처리는 상품, 가입 승인은 승인받은 관리자 (targetAdminName null = 탈퇴한 관리자)
 * resultCode: 신고 처리 OK, FIX, CLOSE / 자동 판매 종료 확인 KEEP, REOPEN / 가입 승인은 승인받은 관리자의 지금 역할 APPROVER, MANAGER
 * itemCount: 반영 이력은 바뀐 상품 수, 신고 처리는 처리한 신고 수, 자동 판매 종료 확인은 상품 수
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminActivityResponseDTO {
	@JsonFormat(pattern = "yyyy-MM-dd HH:mm")
	private LocalDateTime actedAt;
	private Long adminId;
	private String adminName;
	private String activityType;
	private Long historyId;			// 반영 이력 줄만 (= 버전)
	private Long productId;			// 신고 처리만
	private String productName;
	private String resultCode;
	private Integer itemCount;
	private Long targetAdminId;		// 가입 승인만
	private String targetAdminName;
	private String memo;
}
