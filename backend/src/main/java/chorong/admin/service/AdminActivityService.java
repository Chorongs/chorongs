package chorong.admin.service;

import chorong.admin.dto.AdminActivityResponseDTO;
import chorong.common.dto.PageInfo;

/*
 * 관리자 활동 기록 (승인권자만, /api/admin/admins/** 라 AdminInterceptor가 승인권자 확인)
 * 새 테이블 없이 이미 남는 기록(반영 이력, 신고 처리, 자동 판매 종료 확인, 가입 승인)을 모아 최신순으로
 */
public interface AdminActivityService {

	/** 활동 기록 한 쪽 (20건): type이 null이면 전체, 모르는 type, page 0 이하나 너무 큰 번호는 400 (PageInfo.checkPage) */
	PageInfo<AdminActivityResponseDTO> getActivities(String type, int page);

	/** 활동 기록 CSV (지금 칩 기준, 최신순 최대 CsvUtil.MAX_ROWS줄) */
	String exportActivities(String type);
}
