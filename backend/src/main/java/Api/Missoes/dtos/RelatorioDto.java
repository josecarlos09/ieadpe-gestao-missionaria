package Api.Missoes.dtos;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Relatório pronto para tela, PDF e Excel: os três formatos saem deste mesmo objeto, então os totais não divergem.
 * Tipos de coluna: texto, moeda, inteiro, data.
 */
public record RelatorioDto(String tipo, String titulo, String filtros, List<Coluna> colunas,
                           List<Map<String, Object>> linhas, Map<String, Object> totais, LocalDateTime geradoEm,
                           @com.fasterxml.jackson.annotation.JsonInclude(
                                   com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL) Historico historico) {

    /**
     * Valor arrecadado mês a mês no período (relatórios por agente e por congregação). A soma dos meses de uma linha é
     * o total da linha; a soma das linhas de um mês é o total do mês.
     */
    public record Historico(List<String> meses, List<LinhaHistorico> linhas, List<java.math.BigDecimal> totais) {
    }

    public record LinhaHistorico(String rotulo, List<java.math.BigDecimal> valores, java.math.BigDecimal total) {
    }

    public record Coluna(String chave, String titulo, String tipo) {
    }

    public static Coluna texto(String chave, String titulo) {
        return new Coluna(chave, titulo, "texto");
    }

    public static Coluna moeda(String chave, String titulo) {
        return new Coluna(chave, titulo, "moeda");
    }

    public static Coluna inteiro(String chave, String titulo) {
        return new Coluna(chave, titulo, "inteiro");
    }

    public static Coluna data(String chave, String titulo) {
        return new Coluna(chave, titulo, "data");
    }
}
