package Api.Missoes.dtos;

import java.time.LocalDate;
import java.util.UUID;

/** Filtros das prestações (todos opcionais). Período em datas inclusivas. */
public record FiltroPrestacoes(UUID agenteId, UUID talaoId, UUID areaId, UUID congregacaoId, LocalDate desde,
                               LocalDate ate, Boolean estornada) {

    public FiltroPrestacoes comAgente(UUID agente) {
        return new FiltroPrestacoes(agente, talaoId, areaId, congregacaoId, desde, ate, estornada);
    }
}
