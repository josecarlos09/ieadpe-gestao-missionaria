package Api.Missoes.dtos;

import Api.Missoes.enums.SituacaoAgente;
import jakarta.validation.constraints.NotNull;

public record SituacaoAgenteRecordDto(@NotNull(message = "Informe a situação.") SituacaoAgente situacao) {
}
