package chorong.admin.dto;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/*
 * 확인 후 사이트에 반영 (ADMIN-04, API-34)
 * itemIds는 개수 제한 없음: 반영은 작업마다 한 번(PUBLISHED)이라, 나눠 보내면 나머지를 반영할 수 없음
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PublishRequestDTO {

	@NotEmpty
	private List<@NotNull Long> itemIds;	// 고른 바뀐 상품 번호 (확인 필요 CHECK는 넣지 않음, 섞이면 422)

	/*
	 * 기준 버전 (baseVersion) = 상품 내용을 바꾼 마지막 이력 번호 (첫 상품 게시, 반영, 되돌리기 이력 중 history_id 최댓값)
	 * 숨기기, 다시 보이기, 자동 판매 종료는 상태만 바꾸고 반영이 지금 상태를 그대로 지키므로 세지 않음
	 * 화면이 '내가 보고 결정한 시점의 번호'를 보내면 FastAPI가 지금 번호와 비교 → 다르면 409 VERSION_CONFLICT
	 * (그 사이 다른 관리자가 반영하거나 되돌려 상품 내용이 바뀌었으니, 바뀐 상태를 다시 보고 결정하라는 뜻)
	 * 여기 값 = 진행 확인 응답(ImportStatusResponseDTO)의 baseVersion 그대로 (서버가 DB에서 다시 읽지 않음)
	 */
	@NotNull
	private Long baseVersion;
}
