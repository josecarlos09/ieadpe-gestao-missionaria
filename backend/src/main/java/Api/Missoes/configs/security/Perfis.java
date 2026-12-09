package Api.Missoes.configs.security;

/**
 * Nomes dos perfis usados nas regras de rota ({@code hasAnyRole}). Os quatro administrativos têm acesso idêntico
 * (decisão da coordenação, 09/12/2026); AGENTE acessa somente os próprios dados.
 */
public final class Perfis {

    public static final String ADMIN = "ADMIN";
    public static final String PASTOR = "PASTOR";
    public static final String COORDENACAO = "COORDENACAO";
    public static final String FINANCEIRO = "FINANCEIRO";
    public static final String AGENTE = "AGENTE";

    public static final String[] ADMINISTRATIVOS = {ADMIN, PASTOR, COORDENACAO, FINANCEIRO};
    public static final String[] TODOS = {ADMIN, PASTOR, COORDENACAO, FINANCEIRO, AGENTE};

    private Perfis() {
    }
}
