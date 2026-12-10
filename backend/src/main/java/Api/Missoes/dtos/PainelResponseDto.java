package Api.Missoes.dtos;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Painel administrativo: indicadores do período, séries para os gráficos e os últimos lançamentos. */
public record PainelResponseDto(LocalDate desde, LocalDate ate, Indicadores indicadores, List<Mes> evolucaoMensal,
                                List<Grupo> porArea, List<Grupo> porCongregacao, List<Grupo> desempenhoAgentes,
                                List<Situacao> situacaoTaloes, List<PrestacaoResponseDto> ultimasPrestacoes) {

    public record Indicadores(long folhasVendidas, BigDecimal arrecadado, long quantidadePrestacoes,
                              long taloesEntregues, long taloesFinalizados, long taloesDistribuidos,
                              long taloesComAgente, long taloesDisponiveis, long agentesAtivos, long agentesInativos,
                              BigDecimal arrecadadoHoje, BigDecimal arrecadadoMes) {
    }

    /** Mês no formato AAAA-MM. */
    public record Mes(String mes, BigDecimal valor, long folhas) {
    }

    public record Grupo(UUID id, String nome, BigDecimal valor, long folhas) {
    }

    public record Situacao(String situacao, long quantidade) {
    }
}
