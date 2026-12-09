package Api.Missoes.dtos;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;
import Api.Missoes.models.AuditoriaModel;

import java.time.OffsetDateTime;
import java.util.UUID;

/** Registro da trilha. {@code antes} e {@code depois} são o JSON do estado do registro (sem dados sensíveis). */
public record AuditoriaResponseDto(UUID id, OffsetDateTime dataHora, String usuarioLogin, OperacaoAuditoria operacao,
                                   String entidade, String registroId, String antes, String depois,
                                   ResultadoAuditoria resultado, String ip) {

    public static AuditoriaResponseDto de(AuditoriaModel a) {
        return new AuditoriaResponseDto(a.getAuditoriaId(), a.getDataHora(), a.getUsuarioLogin(), a.getOperacao(),
                a.getEntidade(), a.getRegistroId(), a.getAntes(), a.getDepois(), a.getResultado(), a.getIp());
    }
}
