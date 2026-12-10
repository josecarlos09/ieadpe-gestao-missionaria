package Api.Missoes.dtos;

import Api.Missoes.importacao.CamposImportacao;
import Api.Missoes.models.ImportacaoModel;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record ImportacaoResponseDto(UUID id, String tipo, String arquivoNome, String situacao, List<String> colunas,
                                    Map<String, String> mapeamento, List<CamposImportacao.Campo> campos,
                                    int linhasTotal, int linhasValidas, int linhasDuplicadas, int linhasErro,
                                    int linhasImportadas, boolean jaImportado, String enviadoPor,
                                    LocalDateTime criadoEm, LocalDateTime concluidoEm) {

    public static ImportacaoResponseDto de(ImportacaoModel i, Map<String, String> mapeamento, boolean jaImportado) {
        return new ImportacaoResponseDto(i.getImportacaoId(), i.getTipo(), i.getArquivoNome(), i.getSituacao(),
                i.getColunas(), mapeamento, CamposImportacao.de(i.getTipo()), i.getLinhasTotal(), i.getLinhasValidas(),
                i.getLinhasDuplicadas(), i.getLinhasErro(), i.getLinhasImportadas(), jaImportado,
                i.getUsuario() == null ? null : i.getUsuario().getNome(), i.getCriadoEm(), i.getConcluidoEm());
    }

    public static ImportacaoResponseDto de(Api.Missoes.repositorys.ImportacaoResumo r, boolean jaImportado) {
        return new ImportacaoResponseDto(r.importacaoId(), r.tipo(), r.arquivoNome(), r.situacao(), r.colunas(),
                r.mapeamento(), CamposImportacao.de(r.tipo()), r.linhasTotal(), r.linhasValidas(),
                r.linhasDuplicadas(), r.linhasErro(), r.linhasImportadas(), jaImportado, r.enviadoPor(),
                r.criadoEm(), r.concluidoEm());
    }
}
