package chorong.help.repository;

import chorong.help.entity.HelpStat;
import chorong.help.entity.HelpType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface HelpStatRepository extends JpaRepository<HelpStat, Long> {
    Optional<HelpStat> findByTargetKeyAndTargetType(String targetKey, HelpType targetType);

    // 한 종류의 평가 줄 모두 (관리자 도움말 평가 현황 ADMIN-15)
    List<HelpStat> findByTargetType(HelpType targetType);

    @Modifying
    @Query("update HelpStat set openCount = openCount+1 where targetKey = :targetKey")
    int increaseOpenCount(@Param("targetKey") String targetKey);
}
