package Api.Missoes.dtos;

import java.math.BigDecimal;

/** Soma das prestações de um filtro. */
public record TotalPrestacoesResponseDto(long quantidade, long folhas, BigDecimal valor) {
}
