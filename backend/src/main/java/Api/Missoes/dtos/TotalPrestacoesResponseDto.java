package Api.Missoes.dtos;

import java.math.BigDecimal;

/** Soma das prestações não estornadas de um filtro. */
public record TotalPrestacoesResponseDto(long quantidade, long folhas, BigDecimal valor) {
}
