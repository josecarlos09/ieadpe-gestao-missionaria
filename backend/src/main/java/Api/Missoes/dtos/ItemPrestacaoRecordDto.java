package Api.Missoes.dtos;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** Um talão da prestação: quantas folhas voltaram vendidas e se o talão acabou. */
public record ItemPrestacaoRecordDto(
        @NotNull(message = "Informe o talão.")
        UUID talaoId,
        @Min(value = 1, message = "Informe ao menos uma folha.")
        @Max(value = 1000, message = "No máximo 1000 folhas por talão.")
        int quantidadeFolhas,
        boolean finalizaTalao,
        @Size(max = 500, message = "Observações com no máximo 500 caracteres.")
        String observacoes) {
}
