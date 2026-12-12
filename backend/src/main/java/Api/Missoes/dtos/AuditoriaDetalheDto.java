package Api.Missoes.dtos;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Um registro do histórico com o estado do registro afetado. {@code antes} e {@code depois} são JSON; campos com nome
 * de credencial (senha, token, hash...) chegam mascarados. IP e identificador da requisição ficam só no banco: são
 * dados de rastreio técnico, não do histórico que a secretaria consulta.
 */
public record AuditoriaDetalheDto(UUID id, OffsetDateTime dataHora, String usuarioLogin, OperacaoAuditoria operacao,
                                  String entidade, String registroId, ResultadoAuditoria resultado, String antes,
                                  String depois) {
}
