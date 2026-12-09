package Api.Missoes.configs.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;

/**
 * Onde ficam os contadores do limite de tentativas de login. Em produção, no PostgreSQL
 * ({@link ArmazenamentoTentativasBanco}, compartilhado entre réplicas e reinícios); nos testes de unidade, em
 * memória ({@link ArmazenamentoTentativasMemoria}). As duas implementações seguem as mesmas regras.
 */
public interface ArmazenamentoTentativas {

    /** O maior "bloqueado até" ainda vigente entre as chaves, ou {@code null} se nenhuma está bloqueada. */
    Instant bloqueadoAte(Collection<String> chaves, Instant agora);

    /**
     * Soma uma falha (atômico). Se esta falha atingiu {@code maximo}, inicia um bloqueio de
     * {@code base × 2^bloqueiosAnteriores} (até {@code teto}) e devolve até quando; senão {@code null}.
     */
    Instant registrarFalha(String chave, int maximo, Instant agora, Duration janela, Duration base, Duration teto);

    /** Esquece a chave (login correto). */
    void limpar(String chave);

    /** Remove contadores parados há mais de um dia e sem bloqueio vigente. */
    int limparAntigos(Instant agora);
}
