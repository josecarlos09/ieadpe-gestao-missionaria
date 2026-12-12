package Api.Missoes.services;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.enums.TipoRelatorio;

import java.time.LocalDate;
import java.util.UUID;

public interface RelatorioService {

    record Filtros(LocalDate desde, LocalDate ate, UUID areaId, UUID congregacaoId, UUID agenteId, String talao) {

        /** Número do talão sem espaços nas pontas; vazio é "sem filtro". */
        public Filtros {
            talao = talao == null || talao.isBlank() ? null : talao.trim();
        }
    }

    /** Período obrigatório de no máximo 366 dias. */
    RelatorioDto gerar(TipoRelatorio tipo, Filtros filtros);

    /** PDF ou xlsx do mesmo relatório; registra RELATORIO_GERADO na auditoria. */
    ExtratoTalaoService.Arquivo arquivo(TipoRelatorio tipo, Filtros filtros, String formato);
}
