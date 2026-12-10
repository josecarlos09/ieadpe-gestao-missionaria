package Api.Missoes.models;

import Api.Missoes.enums.SituacaoAgente;
import Api.Missoes.utils.Relogio;
import jakarta.persistence.*;
import org.hibernate.annotations.Formula;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** Agente missionário. Congregação e área são escolhidas de forma independente; o acesso (usuário) é opcional. */
@Entity
@Table(name = "tb_agente")
public class AgenteModel implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "agente_id")
    private UUID agenteId;

    @Column(nullable = false, length = 120)
    private String nome;

    @Column(length = 11)
    private String cpf;

    @Column(length = 20)
    private String telefone;

    @Column(length = 160)
    private String email;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "congregacao_id", nullable = false)
    private CongregacaoModel congregacao;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "area_id", nullable = false)
    private AreaModel area;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private SituacaoAgente situacao = SituacaoAgente.ATIVO;

    @Column(name = "data_cadastro", nullable = false)
    private LocalDate dataCadastro;

    @Column(length = 500)
    private String observacoes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private UsuarioModel usuario;

    /** Talões que estão com o agente agora (calculado na consulta, sem N+1). */
    @Formula("(SELECT count(*) FROM tb_talao t WHERE t.agente_atual_id = agente_id)")
    private long quantidadeTaloesComAgente;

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
        if (dataCadastro == null) {
            dataCadastro = criadoEm.toLocalDate();
        }
    }

    @PreUpdate
    void aoAlterar() {
        atualizadoEm = Relogio.agora();
    }

    public boolean ativo() {
        return situacao == SituacaoAgente.ATIVO;
    }

    public UUID getAgenteId() { return agenteId; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getCpf() { return cpf; }
    public void setCpf(String cpf) { this.cpf = cpf; }
    public String getTelefone() { return telefone; }
    public void setTelefone(String telefone) { this.telefone = telefone; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public CongregacaoModel getCongregacao() { return congregacao; }
    public void setCongregacao(CongregacaoModel congregacao) { this.congregacao = congregacao; }
    public AreaModel getArea() { return area; }
    public void setArea(AreaModel area) { this.area = area; }
    public SituacaoAgente getSituacao() { return situacao; }
    public void setSituacao(SituacaoAgente situacao) { this.situacao = situacao; }
    public LocalDate getDataCadastro() { return dataCadastro; }
    public void setDataCadastro(LocalDate dataCadastro) { this.dataCadastro = dataCadastro; }
    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String observacoes) { this.observacoes = observacoes; }
    public UsuarioModel getUsuario() { return usuario; }
    public void setUsuario(UsuarioModel usuario) { this.usuario = usuario; }
    public long getQuantidadeTaloesComAgente() { return quantidadeTaloesComAgente; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
    public long getVersao() { return versao; }
}
