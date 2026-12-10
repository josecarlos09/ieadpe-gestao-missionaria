package Api.Missoes.enums;

/**
 * DISPONIVEL → COM_AGENTE (entregar); COM_AGENTE → COM_AGENTE (transferir); COM_AGENTE → DISPONIVEL (devolver);
 * COM_AGENTE → FINALIZADO (acabou); DISPONIVEL ↔ INATIVO. FINALIZADO é final.
 */
public enum SituacaoTalao {
    DISPONIVEL,
    COM_AGENTE,
    FINALIZADO,
    INATIVO
}
