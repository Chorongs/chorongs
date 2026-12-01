package chorong.help.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Builder
@AllArgsConstructor
public class HelpVote {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long vote_id;
    @NotNull
    private Long memberId;
    @NotNull
    private Long helpId;
    @NotNull
    @Enumerated(EnumType.STRING)
    private Vote voteType;
    @NotNull
    private LocalDateTime createdAt;

    public void updateHelpVote(Vote voteType, LocalDateTime createdAt) {
        this.voteType = voteType;
        this.createdAt = createdAt;
    }

}
