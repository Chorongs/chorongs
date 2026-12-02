package chorong.report.service;

import java.time.LocalDateTime;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import chorong.admin.service.AdminProductService;
import chorong.common.exception.BusinessException;
import chorong.common.exception.ErrorCode;
import chorong.member.repository.MemberRepository;
import chorong.product.entity.LoanProduct;
import chorong.product.entity.ProductStatus;
import chorong.product.repository.LoanProductRepository;
import chorong.report.dto.ReportRequestDTO;
import chorong.report.entity.LoanReport;
import chorong.report.entity.ReportResult;
import chorong.report.entity.ReportStatus;
import chorong.report.entity.ReportType;
import chorong.report.repository.LoanReportRepository;
import chorong.report.util.ReportKeyUtil;

/*
 * 상품 신고 (SUE-01): 저장과 자동 숨김을 한 트랜잭션으로 (B16)
 * 상품 행을 잠근 뒤 확인 → 저장 → 건수 세기: 같은 상품의 신고가 동시에 와도 한 줄씩 처리되어
 * 중복 신고와 '5건 이상' 판단이 어긋나지 않음 (최종 방어는 DB unique(report_key, product_id), B9)
 */
@Service
public class ReportServiceImpl implements ReportService {

	private static final int CONTENT_MAX = 100;		// 기타 내용 최대 글자 수
	private static final long AUTO_HIDE_COUNT = 5;	// 관리자가 아직 처리하지 않은 신고가 이 건수 이상 쌓이면 자동 숨김
	static final String AUTO_HIDE_MEMO = "신고가 " + AUTO_HIDE_COUNT + "건 이상 쌓여 자동으로 숨겼어요";

	private final LoanProductRepository loanProductRepository;
	private final LoanReportRepository loanReportRepository;
	private final MemberRepository memberRepository;
	private final AdminProductService adminProductService;
	private final ReportKeyUtil reportKeyUtil;
	private final int graceDays;	// '문제 없음' 처리 뒤 자동 숨김을 건너뛰는 날 수 (report.grace-days)

	public ReportServiceImpl(LoanProductRepository loanProductRepository, LoanReportRepository loanReportRepository,
			MemberRepository memberRepository, AdminProductService adminProductService, ReportKeyUtil reportKeyUtil,
			@Value("${report.grace-days}") int graceDays) {
		this.loanProductRepository = loanProductRepository;
		this.loanReportRepository = loanReportRepository;
		this.memberRepository = memberRepository;
		this.adminProductService = adminProductService;
		this.reportKeyUtil = reportKeyUtil;
		this.graceDays = graceDays;
	}

	@Override
	@Transactional
	public void saveReport(Long memberId, Long productId, ReportRequestDTO request) {
		// 2. 입력 검사: 기타만 내용 필수, 앞뒤 공백 제거, 100자 (기타가 아니면 내용은 저장하지 않음)
		String content = toContent(request);

		// 3. 상품 확인 (잠금): 없으면 404, 게시가 아니면 409
		LoanProduct product = loanProductRepository.findLockedByProductId(productId)
				.orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
		if (product.getProductStatus() != ProductStatus.ON) {
			throw new BusinessException(ErrorCode.NOT_REPORTABLE);
		}

		// 4. 신고 키 (세션 회원을 찾을 수 없으면 401), 5. 같은 사람이 이미 신고했으면 409
		String reportKey = findReportKey(memberId)
				.orElseThrow(() -> new BusinessException(ErrorCode.LOGIN_REQUIRED));
		if (loanReportRepository.existsByReportKeyAndProductId(reportKey, productId)) {
			throw new BusinessException(ErrorCode.ALREADY_REPORTED);
		}

		// 6. 신고 1행 저장 (접수) / unique(report_key, product_id)에 걸리면 이미 신고한 것으로 409 (B9)
		LocalDateTime now = LocalDateTime.now();
		try {
			loanReportRepository.save(LoanReport.builder()
					.productId(productId)
					.memberId(memberId)
					.reportKey(reportKey)
					.reportType(request.getReportType())
					.content(content)
					.reportStatus(ReportStatus.RECEIVED)
					.createdAt(now)
					.build());
		} catch (DataIntegrityViolationException e) {
			throw new BusinessException(ErrorCode.ALREADY_REPORTED);
		}

		// 7. 미처리 5건 이상 + 게시 + 유예 중 아님 → 자동 숨김 (처리자 null)
		long received = loanReportRepository.countByProductIdAndReportStatus(productId, ReportStatus.RECEIVED);
		if (received >= AUTO_HIDE_COUNT && !isInGrace(productId, now)) {
			adminProductService.changeStatus(productId, ProductStatus.ON, ProductStatus.HIDDEN, null, AUTO_HIDE_MEMO);
		}
	}

	@Override
	@Transactional(readOnly = true)
	public boolean isReported(Long memberId, Long productId) {
		if (memberId == null) {
			return false;
		}
		return findReportKey(memberId)
				.map(reportKey -> loanReportRepository.existsByReportKeyAndProductId(reportKey, productId))
				.orElse(false);
	}

	// 신고 키: 회원 번호로 정상 회원(member_status 1)을 찾아 "login_type:social_id"로 만듦 (탈퇴 회원은 키 없음)
	private Optional<String> findReportKey(Long memberId) {
		return memberRepository.findById(memberId)
				.filter(m -> m.getMemberStatus() == MEMBER_ACTIVE)
				.map(m -> reportKeyUtil.makeKey(m.getLoginType(), m.getSocialId()));
	}

	// 기타: 앞뒤 공백을 지운 내용이 있어야 하고 100자 이하 / 그 밖의 사유: 내용 저장 안 함
	private static String toContent(ReportRequestDTO request) {
		if (request.getReportType() != ReportType.ETC) {
			return null;
		}
		String content = request.getContent() == null ? "" : request.getContent().strip();
		if (content.isEmpty() || content.length() > CONTENT_MAX) {
			throw new BusinessException(ErrorCode.INVALID_INPUT);
		}
		return content;
	}

	// 유예 = 그 상품의 '문제 없음' 처리 중 가장 늦은 시각 + graceDays일 (유예 중에도 신고는 받음)
	private boolean isInGrace(Long productId, LocalDateTime now) {
		return ReportService.inGrace(loanReportRepository.findLastHandledAt(productId, ReportResult.OK), graceDays, now);
	}
}
