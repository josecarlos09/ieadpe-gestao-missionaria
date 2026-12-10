package Api.Missoes.dtos;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

/** Entregar o talão a um agente. Se ele já estiver com outro, só transfere com {@code transferir = true}. */
public record AssociarTalaoRecordDto(@NotNull(message = "Informe o agente.") UUID agenteId, Boolean transferir) {

    public boolean transferencia() {
        return Boolean.TRUE.equals(transferir);
    }
}
