package Api.Missoes.exceptions;

import java.util.Map;

/**
 * Relatório fora dos limites permitidos (período longo demais ou linhas demais) → HTTP 400.
 *
 * <p>Os relatórios PDF são montados inteiros na memória. Sem limite, um período de vários anos chegou a
 * 65 s e 32 MB por requisição (auditoria M-03). Os limites ficam em {@code aplicacao.relatorios.*}.</p>
 */
public class RelatorioLimiteException extends RuntimeException {

    // Campo -> motivo, exibido em detalhesErro.
    private final Map<String, String> detalhes;

    public RelatorioLimiteException(String message, Map<String, String> detalhes) {
        super(message);
        this.detalhes = detalhes;
    }

    public Map<String, String> getDetalhes() {
        return detalhes;
    }
}
