package Api.Missoes.dtos;

import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.models.AssociacaoTalaoModel;

import java.time.LocalDateTime;
import java.util.UUID;

public record AssociacaoResponseDto(UUID id, AgenteResponseDto.Referencia agente, LocalDateTime inicio,
                                    LocalDateTime fim, MotivoFimAssociacao motivoFim, String responsavel) {

    public static AssociacaoResponseDto de(AssociacaoTalaoModel a) {
        return new AssociacaoResponseDto(a.getAssociacaoId(),
                new AgenteResponseDto.Referencia(a.getAgente().getAgenteId(), a.getAgente().getNome()),
                a.getInicio(), a.getFim(), a.getMotivoFim(),
                a.getResponsavel() == null ? null : a.getResponsavel().getNome());
    }
}
