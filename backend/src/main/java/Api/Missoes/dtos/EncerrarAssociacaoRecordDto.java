package Api.Missoes.dtos;

import Api.Missoes.enums.MotivoFimAssociacao;
import jakarta.validation.constraints.NotNull;

/** DEVOLUCAO (talão volta a ficar disponível) ou FINALIZACAO (talão acabou). */
public record EncerrarAssociacaoRecordDto(@NotNull(message = "Informe o motivo.") MotivoFimAssociacao motivo) {
}
