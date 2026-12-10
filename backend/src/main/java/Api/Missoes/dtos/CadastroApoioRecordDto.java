package Api.Missoes.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Nome de área ou congregação. */
public record CadastroApoioRecordDto(@NotBlank @Size(max = 120) String nome) {
}
