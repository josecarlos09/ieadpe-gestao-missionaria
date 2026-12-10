package Api.Missoes.services;

import Api.Missoes.dtos.PainelResponseDto;

import java.time.LocalDate;
import java.util.UUID;

public interface PainelService {

    /** Período vazio = mês corrente até hoje. Área e congregação são opcionais. */
    PainelResponseDto carregar(LocalDate desde, LocalDate ate, UUID areaId, UUID congregacaoId);
}
