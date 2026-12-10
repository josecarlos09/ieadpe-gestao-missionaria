package Api.Missoes.dtos;

import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.TalaoModel;

import java.math.BigDecimal;
import java.util.UUID;

/** Talão visto pelo agente: nunca revela com quem o talão está depois de transferido. */
public record MeuTalaoResponseDto(UUID id, String numero, BigDecimal valorFace, SituacaoTalao situacao,
                                  boolean comigo) {

    public static MeuTalaoResponseDto de(TalaoModel t, UUID agenteId) {
        boolean comigo = t.getAgenteAtual() != null && t.getAgenteAtual().getAgenteId().equals(agenteId);
        return new MeuTalaoResponseDto(t.getTalaoId(), t.getNumero(), t.getValorFace(), t.getSituacao(), comigo);
    }
}
