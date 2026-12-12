package Api.Missoes.dtos;

import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.TalaoModel;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

public record TalaoResponseDto(UUID id, String numero, BigDecimal valorFace, SituacaoTalao situacao,
                               AgenteResponseDto.Referencia agenteAtual, String observacoes,
                               LocalDateTime criadoEm, long versao,
                               /** Entrega ao agente atual; nulo quando o talão não está com ninguém. */
                               LocalDateTime entregueEm) {

    public static TalaoResponseDto de(TalaoModel t) {
        var agente = t.getAgenteAtual() == null ? null
                : new AgenteResponseDto.Referencia(t.getAgenteAtual().getAgenteId(), t.getAgenteAtual().getNome());
        return new TalaoResponseDto(t.getTalaoId(), t.getNumero(), t.getValorFace(), t.getSituacao(), agente,
                t.getObservacoes(), t.getCriadoEm(), t.getVersao(), t.getEntregueEm());
    }
}
