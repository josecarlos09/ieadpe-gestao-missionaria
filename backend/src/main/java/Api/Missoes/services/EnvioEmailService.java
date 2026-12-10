package Api.Missoes.services;

import Api.Missoes.dtos.EnviarRelatorioRecordDto;
import Api.Missoes.dtos.EnvioEmailResponseDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

/** Relatórios enviados por e-mail: envio, histórico e reenvio. A falha fica registrada, nunca some. */
public interface EnvioEmailService {

    EnvioEmailResponseDto enviar(EnviarRelatorioRecordDto dto);

    EnvioEmailResponseDto reenviar(UUID envioId);

    Page<EnvioEmailResponseDto> listar(String situacao, Pageable pageable);
}
