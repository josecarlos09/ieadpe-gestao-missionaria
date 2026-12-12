package Api.Missoes.models;

import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.utils.Relogio;
import jakarta.persistence.*;

import java.io.Serial;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

/** Talão de contribuição: número informado pelo usuário e um único valor de face (2, 10, 20, 50 ou 100). */
@Entity
@Table(name = "tb_talao")
public class TalaoModel implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "talao_id")
    private UUID talaoId;

    @Column(nullable = false, length = 20)
    private String numero;

    @Column(name = "valor_face", nullable = false, precision = 12, scale = 2)
    private BigDecimal valorFace;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private SituacaoTalao situacao = SituacaoTalao.DISPONIVEL;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "agente_atual_id")
    private AgenteModel agenteAtual;

    @Column(length = 500)
    private String observacoes;

    /** Quando foi entregue ao agente atual (a associação aberta; o índice uk_associacao_aberta garante uma só). */
    @org.hibernate.annotations.Formula("(SELECT a.inicio FROM tb_associacao_talao a WHERE a.talao_id = talao_id AND a.fim IS NULL)")
    private LocalDateTime entregueEm;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @Version
    @Column(nullable = false)
    private long versao;

    @PrePersist
    void aoCriar() {
        criadoEm = Relogio.agora();
        atualizadoEm = criadoEm;
    }

    @PreUpdate
    void aoAlterar() {
        atualizadoEm = Relogio.agora();
    }

    public UUID getTalaoId() { return talaoId; }
    public String getNumero() { return numero; }
    public void setNumero(String numero) { this.numero = numero; }
    public BigDecimal getValorFace() { return valorFace; }
    public void setValorFace(BigDecimal valorFace) { this.valorFace = valorFace; }
    public SituacaoTalao getSituacao() { return situacao; }
    public void setSituacao(SituacaoTalao situacao) { this.situacao = situacao; }
    public AgenteModel getAgenteAtual() { return agenteAtual; }
    public void setAgenteAtual(AgenteModel agenteAtual) { this.agenteAtual = agenteAtual; }
    public LocalDateTime getEntregueEm() { return entregueEm; }
    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String observacoes) { this.observacoes = observacoes; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
    public long getVersao() { return versao; }
}
