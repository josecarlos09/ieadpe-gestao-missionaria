package Api.Missoes.dtos;

import Api.Missoes.validates.CpfConstraint;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.util.UUID;

/** Cadastro e edição do agente. {@code acesso} só é usado no cadastro (cria o usuário AGENTE na mesma transação). */
public record AgenteRecordDto(
        @NotBlank(message = "Informe o nome.")
        @Size(max = 120, message = "Nome com no máximo 120 caracteres.")
        String nome,
        @CpfConstraint
        String cpf,
        @Size(max = 20, message = "Telefone com no máximo 20 caracteres.")
        String telefone,
        @Email(message = "E-mail inválido.")
        @Size(max = 160, message = "E-mail com no máximo 160 caracteres.")
        String email,
        @NotNull(message = "Informe a congregação.")
        UUID congregacaoId,
        @NotNull(message = "Informe a área.")
        UUID areaId,
        @PastOrPresent(message = "A data de cadastro não pode estar no futuro.")
        LocalDate dataCadastro,
        @Size(max = 500, message = "Observações com no máximo 500 caracteres.")
        String observacoes,
        @Valid
        AcessoAgenteRecordDto acesso) {
}
