package Api.Missoes.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/** Relatório enviado por e-mail (ou tentativa que falhou), com os filtros para reenviar. */
@Entity
@Table(name = "tb_envio_email")
@Getter
@Setter
public class EnvioEmailModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "envio_id")
    private UUID envioId;

    private String relatorio;
    private String formato;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private Map<String, Object> filtros;

    private String destinatario;
    private String assunto;
    private String mensagem;
    private String situacao;
    private String erro;
    private int tentativas;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private UsuarioModel usuario;

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    @Column(name = "enviado_em")
    private LocalDateTime enviadoEm;

    @Column(name = "reenvio_de_id")
    private UUID reenvioDeId;
}
