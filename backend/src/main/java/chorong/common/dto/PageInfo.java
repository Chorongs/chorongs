package chorong.common.dto;

import java.util.List;

import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 쪽 나눔 응답 data = { list, total, page, size }
 * 요청 page는 1부터, size는 기본 20, 최대 50 (B10)
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PageInfo<T> {
	private List<T> list;	// 이번 쪽 목록
	private Long total;		// 전체 개수
	private Integer page;	// 현재 쪽 번호 (1부터)
	private Integer size;	// 한 쪽 개수

	/**
	 * 요청 쪽 번호 확인 (B2): 0 이하, 또는 앞 쪽들의 줄 수 (page - 1) * size가 int 범위를 넘는 큰 번호면 400
	 * (Spring Data는 건너뛸 줄 수를 int로 바꾸다 예외를 내서, 막지 않으면 500이 나감)
	 */
	public static void checkPage(int page, int size) {
		if (page < 1 || (long) (page - 1) * size > Integer.MAX_VALUE) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
	}
}
