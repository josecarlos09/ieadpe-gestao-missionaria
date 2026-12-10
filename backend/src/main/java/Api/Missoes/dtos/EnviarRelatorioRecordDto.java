package Api.Missoes.dtos;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.UUID;

/** Pedido de envio de relatório por e-mail: os mesmos filtros da tela, mais destinatário, assunto e mensagem. */
public record EnviarRelatorioRecordDto(
        @NotBlank(message = "Escolha o relatório.") String tipo,
        @NotBlank @Pattern(regexp = "pdf|xlsx", message = "Formato inválido. Use pdf ou xlsx.") String formato,
        @NotNull(message = "Informe o início do período.") LocalDate desde,
        @NotNull(message = "Informe o fim do período.") LocalDate ate,
        UUID areaId,
        UUID congregacaoId,
        UUID agenteId,
        @NotBlank(message = "Informe o e-mail do destinatário.") @Email(message = "E-mail do destinatário inválido.")
        @Size(max = 254) String destinatario,
        @Size(max = 200, message = "Assunto com no máximo 200 caracteres.") String assunto,
        @Size(max = 2000, message = "Mensagem com no máximo 2000 caracteres.") String mensagem) {
}
