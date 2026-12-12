package Api.Missoes.dtos;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Uma linha do histórico de operações, sem o estado do registro: {@code temDetalhes} diz se há o que mostrar em
 * {@code GET /auditoria/{id}}; {@code alteracao}, se há antes e depois (algo mudou), e não só o que foi gravado.
 */
public record AuditoriaResumoDto(UUID id, OffsetDateTime dataHora, String usuarioLogin, OperacaoAuditoria operacao,
                                 String entidade, String registroId, ResultadoAuditoria resultado,
                                 boolean temDetalhes, boolean alteracao) {
}
