package Api.Missoes.enums;

/** Operações registradas na trilha de auditoria. As fases seguintes acrescentam as operações dos seus módulos. */
public enum OperacaoAuditoria {
    LOGIN,
    LOGIN_FALHA,
    LOGOUT,
    USUARIO_CRIADO,
    USUARIO_ALTERADO,
    USUARIO_INATIVADO,
    USUARIO_REATIVADO,
    SENHA_ALTERADA,
    SENHA_REDEFINIDA
}
