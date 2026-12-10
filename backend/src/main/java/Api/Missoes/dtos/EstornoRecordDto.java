package Api.Missoes.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EstornoRecordDto(
        @NotBlank(message = "Informe o motivo do estorno.")
        @Size(max = 300, message = "Motivo com no máximo 300 caracteres.")
        String motivo) {
}
