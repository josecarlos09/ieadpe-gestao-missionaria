package Api.Missoes.models;

import Api.Missoes.enums.MotivoFimAssociacao;
import jakarta.persistence.*;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.UUID;

/** Período em que um talão esteve com um agente. Aberta enquanto {@code fim} é nulo. */
@Entity
@Table(name = "tb_associacao_talao")
public class AssociacaoTalaoModel implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "associacao_id")
    private UUID associacaoId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "talao_id", nullable = false)
    private TalaoModel talao;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "agente_id", nullable = false)
    private AgenteModel agente;

    @Column(nullable = false)
    private LocalDateTime inicio;

    private LocalDateTime fim;

    @Enumerated(EnumType.STRING)
    @Column(name = "motivo_fim", length = 15)
    private MotivoFimAssociacao motivoFim;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "responsavel_id")
    private UsuarioModel responsavel;

    public UUID getAssociacaoId() { return associacaoId; }
    public TalaoModel getTalao() { return talao; }
    public void setTalao(TalaoModel talao) { this.talao = talao; }
    public AgenteModel getAgente() { return agente; }
    public void setAgente(AgenteModel agente) { this.agente = agente; }
    public LocalDateTime getInicio() { return inicio; }
    public void setInicio(LocalDateTime inicio) { this.inicio = inicio; }
    public LocalDateTime getFim() { return fim; }
    public void setFim(LocalDateTime fim) { this.fim = fim; }
    public MotivoFimAssociacao getMotivoFim() { return motivoFim; }
    public void setMotivoFim(MotivoFimAssociacao motivoFim) { this.motivoFim = motivoFim; }
    public UsuarioModel getResponsavel() { return responsavel; }
    public void setResponsavel(UsuarioModel responsavel) { this.responsavel = responsavel; }
}
