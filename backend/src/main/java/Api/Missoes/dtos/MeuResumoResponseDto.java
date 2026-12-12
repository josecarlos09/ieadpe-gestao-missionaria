package Api.Missoes.dtos;

import java.math.BigDecimal;

/** Totais do próprio agente (das prestações de contas). */
public record MeuResumoResponseDto(long taloesComigo, long folhasMes, BigDecimal valorMes, long folhasAno,
                                   BigDecimal valorAno, BigDecimal valorTotal) {
}
