package Api.Missoes.dtos;

import Api.Missoes.enums.StatusUsuario;
import jakarta.validation.constraints.NotNull;

public record StatusUsuarioRecordDto(@NotNull(message = "Informe a situação.") StatusUsuario status) {
}
