package Api.Missoes.dtos;

import java.math.BigDecimal;

/** Totais do próprio agente (prestações não estornadas). */
public record MeuResumoResponseDto(long taloesComigo, long folhasMes, BigDecimal valorMes, long folhasAno,
                                   BigDecimal valorAno, BigDecimal valorTotal) {
}
