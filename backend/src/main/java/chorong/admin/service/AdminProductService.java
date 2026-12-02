package chorong.admin.service;

import java.util.Map;

import chorong.admin.dto.ProductStatusRequestDTO;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.product.entity.ProductStatus;

/*
 * 상품 숨기기, 다시 보이기, 상품 전체 값 보기 (ADMIN-11)
 */
public interface AdminProductService {

	/** 409 문구: 이미 처리함, 동시에 먼저 처리됨, 상품이 이미 그 상태 (신고 처리 SUE-02도 씀) */
	String MSG_ALREADY_DONE = "다른 관리자가 먼저 처리했거나 상품 상태가 바뀌었어요";

	/** 관리자 메모 최대 글자 수 (숨기는 이유, 신고 처리 메모) */
	int MEMO_MAX = 100;

	/** 관리자 메모: 앞뒤 공백을 지움 (비었거나 공백만이면 null), 지운 뒤 MEMO_MAX자를 넘으면 400 */
	static String toMemo(String memo) {
		if (memo == null || memo.isBlank()) {
			return null;
		}
		String stripped = memo.strip();
		if (stripped.length() > MEMO_MAX) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		return stripped;
	}

	/**
	 * 상품 상태 바꾸기 (게시 ↔ 숨김): 지금 상태가 from일 때만 to로 바꾸고 반영 이력 (HIDE 또는 SHOW) + 변경 기록 + 상품 캐시 비우기
	 * 숨기기, 다시 보이기 (ADMIN-11), 신고 자동 숨김 (SUE-01), 신고 처리 (SUE-02)가 같이 씀. 부르는 쪽 트랜잭션 안에서 실행
	 * adminId: 처리한 관리자 (자동 숨김은 null) / 돌려주는 값: 바뀌었으면 true, 이미 다른 상태라 안 바뀌었으면 false (이력 없음)
	 */
	boolean changeStatus(Long productId, ProductStatus from, ProductStatus to, Long adminId, String memo);

	/** 숨기기, 다시 보이기 (API-49) */
	void updateProductStatus(Long adminId, Long productId, ProductStatusRequestDTO request);

	/** 상품 1개 전체 값 (FastAPI, 키는 DB 칼럼 이름, 숨김 상품 포함). 신고 상품 확인용, 없는 상품은 404 */
	Map<String, Object> getProduct(Long productId);
}
