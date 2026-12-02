package chorong.report.service;

import java.time.LocalDateTime;

import chorong.report.dto.ReportRequestDTO;

/*
 * 상품 신고 (SUE-01)
 */
public interface ReportService {

	/** member_status 정상 (신고하는 회원, 관리자가 보는 신고자가 탈퇴했는지 볼 때. 신고 저장과 처리 화면이 같이 씀) */
	int MEMBER_ACTIVE = 1;

	/**
	 * 유예 중인지: '문제 없음' 처리 중 가장 늦은 시각(lastOk) + graceDays일이 아직 안 됐으면 유예 (처리한 적 없으면 아님)
	 * 자동 숨김 건너뛰기(신고 저장)와 신고 목록의 유예 남은 일수가 같은 기준을 씀
	 */
	static boolean inGrace(LocalDateTime lastOk, int graceDays, LocalDateTime now) {
		return lastOk != null && now.isBefore(lastOk.plusDays(graceDays));
	}

	/** 신고 저장 (회원 상품당 1회) + 미처리 5건 이상이면 자동 숨김 */
	void saveReport(Long memberId, Long productId, ReportRequestDTO request);

	/** 이 회원이 이 상품을 신고했는지 (상품 상세 reported, PROD-01). 비회원(null)이나 찾을 수 없는 회원은 false */
	boolean isReported(Long memberId, Long productId);
}
