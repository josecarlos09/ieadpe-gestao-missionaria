package Api.Missoes.models;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;
import jakarta.persistence.*;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Registro da trilha de auditoria (tabela {@code tb_auditoria}). Imutável: o banco recusa alteração e exclusão.
 * {@code antes} e {@code depois} guardam o estado do registro em JSON, sem dados sensíveis (senhas).
 */
@Entity
@Immutable
@Table(name = "tb_auditoria")
public class AuditoriaModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "auditoria_id")
    private UUID auditoriaId;

    @Column(name = "usuario_id")
    private UUID usuarioId;

    @Column(name = "usuario_login", length = 60)
    private String usuarioLogin;

    @Column(name = "data_hora", nullable = false)
    private OffsetDateTime dataHora;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private OperacaoAuditoria operacao;

    @Column(nullable = false, length = 40)
    private String entidade;

    @Column(name = "registro_id", length = 64)
    private String registroId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private String antes;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private String depois;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ResultadoAuditoria resultado;

    @Column(length = 64)
    private String ip;

    @Column(name = "requisicao_id", length = 64)
    private String requisicaoId;

    protected AuditoriaModel() {
    }

    public AuditoriaModel(UUID usuarioId, String usuarioLogin, OffsetDateTime dataHora, OperacaoAuditoria operacao,
                          String entidade, String registroId, String antes, String depois,
                          ResultadoAuditoria resultado, String ip, String requisicaoId) {
        this.usuarioId = usuarioId;
        this.usuarioLogin = usuarioLogin;
        this.dataHora = dataHora;
        this.operacao = operacao;
        this.entidade = entidade;
        this.registroId = registroId;
        this.antes = antes;
        this.depois = depois;
        this.resultado = resultado;
        this.ip = ip;
        this.requisicaoId = requisicaoId;
    }

    public UUID getAuditoriaId() {
        return auditoriaId;
    }

    public UUID getUsuarioId() {
        return usuarioId;
    }

    public String getUsuarioLogin() {
        return usuarioLogin;
    }

    public OffsetDateTime getDataHora() {
        return dataHora;
    }

    public OperacaoAuditoria getOperacao() {
        return operacao;
    }

    public String getEntidade() {
        return entidade;
    }

    public String getRegistroId() {
        return registroId;
    }

    public String getAntes() {
        return antes;
    }

    public String getDepois() {
        return depois;
    }

    public ResultadoAuditoria getResultado() {
        return resultado;
    }

    public String getIp() {
        return ip;
    }

    public String getRequisicaoId() {
        return requisicaoId;
    }
}
