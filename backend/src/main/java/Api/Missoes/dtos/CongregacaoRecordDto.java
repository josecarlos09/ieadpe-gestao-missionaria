package Api.Missoes.dtos;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Congregação: nome e a área a que pertence (obrigatória). */
public record CongregacaoRecordDto(@NotBlank(message = "Informe o nome.")
                                   @Size(max = 120, message = "Nome com no máximo 120 caracteres.") String nome,
                                   @NotNull(message = "Escolha a área.") UUID areaId) {
}
