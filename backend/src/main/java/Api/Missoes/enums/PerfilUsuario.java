package Api.Missoes.enums;

/**
 * Perfis de acesso. ADMIN, PASTOR, COORDENACAO e FINANCEIRO são administrativos e têm o mesmo acesso (decisão da
 * coordenação, 09/12/2026). AGENTE acessa somente os próprios dados.
 */
public enum PerfilUsuario {
    ADMIN,
    PASTOR,
    COORDENACAO,
    FINANCEIRO,
    AGENTE;

    public boolean administrativo() {
        return this != AGENTE;
    }

    /** Autoridade usada pelo Spring Security ({@code hasRole("ADMIN")} confere {@code ROLE_ADMIN}). */
    public String autoridade() {
        return "ROLE_" + name();
    }
}
