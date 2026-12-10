package Api.Missoes.services;

import Api.Missoes.dtos.ImportacaoLinhaResponseDto;
import Api.Missoes.dtos.ImportacaoResponseDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.Map;
import java.util.UUID;

/**
 * Importação de planilhas: envio (detecta colunas e sugere o mapeamento), prévia (valida cada linha e marca
 * duplicidades), confirmação (grava as linhas válidas numa única transação) e descarte.
 */
public interface ImportacaoService {

    ImportacaoResponseDto enviar(String tipo, String nomeArquivo, byte[] conteudo);

    ImportacaoResponseDto previa(UUID id, Map<String, String> mapeamento);

    ImportacaoResponseDto confirmar(UUID id, boolean confirmarRepeticao);

    ImportacaoResponseDto descartar(UUID id);

    ImportacaoResponseDto buscar(UUID id);

    Page<ImportacaoResponseDto> listar(Pageable pageable);

    Page<ImportacaoLinhaResponseDto> linhas(UUID id, String situacao, Pageable pageable);
}
