package chorong.report.service;

import chorong.report.dto.ReportRequestDTO;

/*
 * 상품 신고 (SUE-01)
 */
public interface ReportService {

	/** member_status 정상 (신고하는 회원, 관리자가 보는 신고자가 탈퇴했는지 볼 때. 신고 저장과 처리 화면이 같이 씀) */
	int MEMBER_ACTIVE = 1;

	/** 신고 저장 (회원 상품당 1회) + 미처리 5건 이상이면 자동 숨김 */
	void saveReport(Long memberId, Long productId, ReportRequestDTO request);

	/** 이 회원이 이 상품을 신고했는지 (상품 상세 reported, PROD-01). 비회원(null)이나 찾을 수 없는 회원은 false */
	boolean isReported(Long memberId, Long productId);
}
