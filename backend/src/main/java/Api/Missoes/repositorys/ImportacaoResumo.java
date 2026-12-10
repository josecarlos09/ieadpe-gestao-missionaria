package Api.Missoes.repositorys;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Uma importação sem o arquivo guardado (até 5 MB): o que a listagem e o detalhe mostram. O arquivo
 * só é lido na prévia e na confirmação, pela entidade completa.
 */
public record ImportacaoResumo(UUID importacaoId, String tipo, String arquivoNome, String arquivoHash,
                               String situacao, List<String> colunas, Map<String, String> mapeamento,
                               int linhasTotal, int linhasValidas, int linhasDuplicadas, int linhasErro,
                               int linhasImportadas, String enviadoPor, LocalDateTime criadoEm,
                               LocalDateTime concluidoEm) {
}
