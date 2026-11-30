package chorong.admin.entity;

/*
 * product_snapshot.check_result 코드 값 (자동 판매 종료 확인용, 비면 확인 전)
 */
public enum CheckResult {
	KEEP,	// 확인함 (판매 종료 유지)
	REOPEN	// 다시 게시함
}
