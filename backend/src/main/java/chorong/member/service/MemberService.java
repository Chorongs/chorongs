package chorong.member.service;

import chorong.member.dto.MemberResponseDTO;
import chorong.member.dto.MemberUpdateRequestDTO;
import chorong.member.dto.MySummaryResponseDTO;

/*
 * 회원 정보 수정, 탈퇴, MY 요약 (MEM-11, MEM-07, MEM-13)
 * 모두 세션 회원 번호로 처리 (B3)
 */
public interface MemberService {

    // MY 요약: 찜, 최근 본, 비교 내역 개수 + 계산기 5종(대출 이자, DSR, 갈아타기, 집 살 때 대출한도, 상환능력 기반)의 저장 기록 개수
    MySummaryResponseDTO getMySummary(Long memberId);

    // 회원 탈퇴 (MEM-07): 이용 기록 삭제 (찜, 최근 본, 검색, 비교, 추천 결과, 진단 리포트, 계산 기록 5종과 딸린 대출 행, 도움말 평가)
    //   → member 정리 (닉네임 '탈퇴한 회원', 출생연도, 생일, login_type, social_id null, member_status 0)
    // 한 번에 처리 @Transactional (B16), 중간 실패 시 전부 되돌림
    void withdraw(Long memberId);

    // 회원 정보 수정 (MEM-11): 닉네임 (앞뒤 공백 제거, 2~12자), 생년월일 (둘 다, 형식, 미래, 1900년 이전) → 저장, 바꿀 것만 (B2, B3)
    MemberResponseDTO updateMember(Long memberId, MemberUpdateRequestDTO updateDTO);
}
