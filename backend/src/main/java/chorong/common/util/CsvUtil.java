package chorong.common.util;

import java.nio.charset.StandardCharsets;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

/*
 * 관리자 목록 CSV 내려받기 (엑셀에서 바로 열림, 라이브러리 없이)
 * - 맨 앞 BOM: 엑셀이 UTF-8로 읽어 한글이 안 깨짐 / 줄 끝 CRLF
 * - 칸에 쉼표, 따옴표, 줄바꿈이 있으면 따옴표로 감싸고 안의 따옴표는 두 번
 * - 칸이 = + - @ 로 시작하면 앞에 ' 를 붙임: 엑셀이 신고 내용, 메모 같은 글을 수식으로 실행하지 않게 (CSV 수식 주입 방지)
 */
public class CsvUtil {

	private CsvUtil() {}

	private static final String BOM = "\uFEFF";
	private static final String LINE_END = "\r\n";

	/** 코드 → 글 표에 없는 코드를 칸에 쓸 글 (영어 코드가 그대로 보이지 않게) */
	public static final String UNKNOWN_LABEL = "기타";

	/** CSV 최대 줄 수 (활동 기록, 신고 상품 목록, 반영 이력 모두 최신순 또는 목록 순서로 이만큼) */
	public static final int MAX_ROWS = 5000;

	/** 시각 칸 모양 */
	public static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

	/** 처리한 관리자가 탈퇴해 이름이 없을 때 '누가' 칸 */
	public static final String REMOVED_ADMIN = "탈퇴한 관리자";

	/** 오라클 IN 목록 최대 개수 */
	public static final int IN_LIMIT = 1000;

	/**
	 * 번호 목록을 IN_LIMIT개씩 나눠 조회해 합침 (CSV는 최대 5,000줄이라 상품, 관리자 번호가 1,000개를 넘을 수 있음)
	 * CSV 밖에서도 씀: 번호가 1,000개를 넘을 수 있는 조회 (반영 이력의 바뀐 상품, 되돌리기 미리 보기, 신고자 회원 등)
	 * finder: 번호 1,000개 이하를 받아 조회하는 함수 (예: repository::findAllById)
	 */
	public static <T> List<T> findInChunks(List<Long> ids, Function<List<Long>, ? extends Collection<T>> finder) {
		List<T> found = new ArrayList<>();
		for (int from = 0; from < ids.size(); from += IN_LIMIT) {
			found.addAll(finder.apply(ids.subList(from, Math.min(from + IN_LIMIT, ids.size()))));
		}
		return found;
	}

	/** 머리 줄 + 내용 줄들 → CSV 글 전체 (null 칸은 빈칸) */
	public static String document(List<String> header, List<List<Object>> rows) {
		StringBuilder csv = new StringBuilder(BOM).append(line(header));
		rows.forEach(row -> csv.append(line(row)));
		return csv.toString();
	}

	/** CSV 글을 내려받기 응답으로 (파일 이름은 한글 가능, UTF-8로 알림) */
	public static ResponseEntity<byte[]> download(String fileName, String csv) {
		ContentDisposition disposition = ContentDisposition.attachment()
				.filename(fileName, StandardCharsets.UTF_8)
				.build();
		return ResponseEntity.ok()
				.header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
				.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
				.body(csv.getBytes(StandardCharsets.UTF_8));
	}

	static String line(List<?> cells) {
		return cells.stream().map(CsvUtil::cell).collect(Collectors.joining(",")) + LINE_END;
	}

	static String cell(Object value) {
		if (value == null) {
			return "";
		}
		String text = value.toString();
		if (!text.isEmpty() && "=+-@".indexOf(text.charAt(0)) >= 0) {
			text = "'" + text;
		}
		if (text.contains(",") || text.contains("\"") || text.contains("\n") || text.contains("\r")) {
			text = "\"" + text.replace("\"", "\"\"") + "\"";
		}
		return text;
	}
}
