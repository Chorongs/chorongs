package chorong.common.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

/*
 * CSV 내려받기 글 만들기: 엑셀 한글, 칸 나눔, 수식 주입 방지
 */
class CsvUtilTest {

	@Test
	void 맨_앞에_BOM이_있어_엑셀이_한글을_읽음() {
		// Given, When
		String csv = CsvUtil.document(List.of("상품명"), List.of());

		// Then
		assertTrue(csv.startsWith("\uFEFF상품명"));
	}

	@Test
	void 쉼표와_따옴표가_있는_칸은_따옴표로_감쌈() {
		// Given, When
		String cell = CsvUtil.cell("가, \"나\"");

		// Then
		assertEquals("\"가, \"\"나\"\"\"", cell);
	}

	@Test
	void 등호로_시작하는_칸은_수식으로_실행되지_않게_작은따옴표() {
		// Given, When
		String cell = CsvUtil.cell("=HYPERLINK(\"http://x\")");

		// Then
		assertTrue(cell.startsWith("\"'="));
	}

	@Test
	void null_칸은_빈칸() {
		// Given, When
		String line = CsvUtil.line(Arrays.asList("가", null, 3));

		// Then
		assertTrue(line.startsWith("가,,3"));
	}

	@Test
	void 줄_끝은_CRLF() {
		// Given, When
		String line = CsvUtil.line(Arrays.asList("가", null, 3));

		// Then
		assertTrue(line.endsWith("3\r\n"));
	}
}
