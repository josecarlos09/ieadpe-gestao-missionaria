package Api.Missoes.dtos;

import jakarta.validation.constraints.NotNull;

import java.util.Map;

/** Coluna da planilha escolhida para cada campo (chave do campo → nome da coluna). */
public record PreviaImportacaoRecordDto(@NotNull(message = "Informe o mapeamento das colunas.")
                                        Map<String, String> mapeamento) {
}
