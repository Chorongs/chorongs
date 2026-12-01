package chorong.help.repository;

import chorong.help.entity.HelpVote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface HelpVoteRepository extends JpaRepository<HelpVote, Long> {

    Optional<HelpVote> findByMemberIdAndHelpId(Long memberId, Long helpId);
    void deleteByMemberId(Long memberId);
}
