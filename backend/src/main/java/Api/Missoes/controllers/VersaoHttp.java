package Api.Missoes.controllers;

import org.springframework.http.ResponseEntity;

/**
 * Conversão entre a versão do registro ({@code @Version}) e os cabeçalhos HTTP
 * {@code ETag} / {@code If-Match}.
 *
 * <p>O GET e o PATCH/PUT devolvem {@code ETag: "<versão>"}. Quem quiser garantir que não
 * está sobrescrevendo uma alteração feita por outra pessoa envia {@code If-Match: "<versão>"};
 * se o registro mudou nesse meio-tempo, a API responde 412 e nada é gravado.</p>
 */
final class VersaoHttp {

    private VersaoHttp() {
    }

    /**
     * Lê {@code If-Match}. Aceita {@code "3"}, {@code W/"3"} ou {@code 3}. Ausente ou {@code *} = sem verificação.
     *
     * @throws IllegalArgumentException (HTTP 400) se o valor não for uma versão numérica.
     */
    static Long versaoDoIfMatch(String ifMatch) {
        if (ifMatch == null || ifMatch.isBlank() || ifMatch.trim().equals("*")) {
            return null;
        }
        String valor = ifMatch.trim();
        if (valor.startsWith("W/")) {
            valor = valor.substring(2);
        }
        valor = valor.replace("\"", "");
        try {
            return Long.valueOf(valor);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("O cabeçalho If-Match deve conter a versão do registro, por exemplo \"3\".");
        }
    }

    /**
     * If-Match obrigatório (auditoria do banco, BD-09): ausente ou {@code *} → HTTP 428. O front sempre envia a
     * versão lida; sem ela, uma alteração podia sobrescrever o que outra pessoa gravou depois da leitura.
     */
    static Long versaoObrigatoria(String ifMatch, String recurso) {
        Long versao = versaoDoIfMatch(ifMatch);
        if (versao == null) {
            throw new Api.Missoes.exceptions.VersaoObrigatoriaException(recurso);
        }
        return versao;
    }

    static String etag(Long versao) {
        return versao == null ? null : "\"" + versao + "\"";
    }

    static <T> ResponseEntity<T> comEtag(ResponseEntity.BodyBuilder builder, Long versao, T corpo) {
        String etag = etag(versao);
        return (etag == null ? builder : builder.eTag(etag)).body(corpo);
    }
}
