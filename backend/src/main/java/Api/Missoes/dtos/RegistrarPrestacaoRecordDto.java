package Api.Missoes.dtos;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Prestação de contas de um agente: um ou mais talões, tudo gravado junto ou nada. Data vazia = hoje. */
public record RegistrarPrestacaoRecordDto(
        @NotNull(message = "Informe o agente.")
        UUID agenteId,
        LocalDate dataPrestacao,
        @NotEmpty(message = "Informe ao menos um talão.")
        @Size(max = 100, message = "No máximo 100 talões por prestação.")
        List<@Valid ItemPrestacaoRecordDto> itens) {
}
