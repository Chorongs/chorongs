package chorong.common.util;

import java.nio.charset.StandardCharsets;
import java.util.List;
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

	private static final String BOM = "﻿";
	private static final String LINE_END = "\r\n";

	/** 코드 → 글 표에 없는 코드를 칸에 쓸 글 (영어 코드가 그대로 보이지 않게) */
	public static final String UNKNOWN_LABEL = "기타";

	/** 머리 줄 + 내용 줄들 → CSV 글 전체 (null 칸은 빈칸) */
	public static String document(List<String> header, List<List<Object>> rows) {
		StringBuilder csv = new StringBuilder(BOM).append(line(List.copyOf(header)));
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
