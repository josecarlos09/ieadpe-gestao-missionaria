package Api.Missoes.dtos;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Relatório pronto para tela, PDF e Excel: os três formatos saem deste mesmo objeto, então números e totais
 * não divergem. Não há subtotais: cada valor aparece uma vez na linha dele e outra no total geral. Tipos de coluna: texto, moeda, inteiro, data.
 *
 * @param filtros          resumo em uma linha (período e recortes), gravado na auditoria
 * @param periodo          "01/12/2026 a 31/12/2026"
 * @param filtrosAplicados recortes além do período (área, congregação, agente, talão); vazio quando não há
 * @param resumo           indicadores do recorte inteiro, contados no banco (distintos, não somados por linha)
 */
public record RelatorioDto(String tipo, String titulo, String filtros, String periodo,
                           List<FiltroAplicado> filtrosAplicados, Resumo resumo, List<Coluna> colunas,
                           List<Map<String, Object>> linhas, Map<String, Object> totais, LocalDateTime geradoEm,
                           @JsonInclude(JsonInclude.Include.NON_NULL) Historico historico) {

    /** Um recorte escolhido (ex.: Área: Agreste). */
    public record FiltroAplicado(String rotulo, String valor) {
    }

    /**
     * Indicadores do recorte. Talões, agentes, congregações e áreas são contados sem repetição: um talão com duas
     * prestações conta uma vez.
     */
    public record Resumo(BigDecimal valor, long prestacoes, long taloes, long folhas, long agentes,
                         long congregacoes, long areas) {
    }

    /**
     * Valor arrecadado mês a mês no período (relatórios por agente e por congregação). A soma dos meses de uma linha é
     * o total da linha; a soma das linhas de um mês é o total do mês.
     */
    public record Historico(List<String> meses, List<LinhaHistorico> linhas, List<BigDecimal> totais) {
    }

    public record LinhaHistorico(String rotulo, List<BigDecimal> valores, BigDecimal total) {
    }

    public record Coluna(String chave, String titulo, String tipo) {

        public boolean numerica() {
            return "moeda".equals(tipo) || "inteiro".equals(tipo);
        }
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
