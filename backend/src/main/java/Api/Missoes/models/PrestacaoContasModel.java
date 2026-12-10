package Api.Missoes.models;

import Api.Missoes.enums.OrigemPrestacao;
import jakarta.persistence.*;

import java.io.Serial;
import java.io.Serializable;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Prestação de contas de um talão numa data. Imutável depois de gravada: só os campos de estorno mudam, uma única
 * vez. Congregação e área são as do agente no dia do lançamento.
 */
@Entity
@Table(name = "tb_prestacao_contas")
public class PrestacaoContasModel implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "prestacao_id")
    private UUID prestacaoId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "talao_id", nullable = false, updatable = false)
    private TalaoModel talao;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "agente_id", nullable = false, updatable = false)
    private AgenteModel agente;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "congregacao_id", nullable = false, updatable = false)
    private CongregacaoModel congregacao;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "area_id", nullable = false, updatable = false)
    private AreaModel area;

    @Column(name = "data_prestacao", nullable = false, updatable = false)
    private LocalDate dataPrestacao;

    @Column(name = "quantidade_folhas", nullable = false, updatable = false)
    private int quantidadeFolhas;

    @Column(name = "valor_unitario", nullable = false, updatable = false, precision = 12, scale = 2)
    private BigDecimal valorUnitario;

    @Column(name = "valor_total", nullable = false, updatable = false, precision = 12, scale = 2)
    private BigDecimal valorTotal;

    @Column(name = "finaliza_talao", nullable = false, updatable = false)
    private boolean finalizaTalao;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 12)
    private OrigemPrestacao origem = OrigemPrestacao.MANUAL;

    @Column(name = "importacao_id", updatable = false)
    private UUID importacaoId;

    @Column(length = 500, updatable = false)
    private String observacoes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "registrado_por_id", updatable = false)
    private UsuarioModel registradoPor;

    @Column(name = "registrado_em", nullable = false, updatable = false)
    private LocalDateTime registradoEm;

    @Column(nullable = false)
    private boolean estornada;

    @Column(name = "estornada_em")
    private LocalDateTime estornadaEm;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "estornada_por_id")
    private UsuarioModel estornadaPor;

    @Column(name = "motivo_estorno", length = 300)
    private String motivoEstorno;

    /** Marca o estorno (uma vez só; quem chama garante que ainda não foi estornada). */
    public void estornar(UsuarioModel por, String motivo, LocalDateTime quando) {
        this.estornada = true;
        this.estornadaPor = por;
        this.motivoEstorno = motivo;
        this.estornadaEm = quando;
    }

    public UUID getPrestacaoId() { return prestacaoId; }
    public TalaoModel getTalao() { return talao; }
    public void setTalao(TalaoModel talao) { this.talao = talao; }
    public AgenteModel getAgente() { return agente; }
    public void setAgente(AgenteModel agente) { this.agente = agente; }
    public CongregacaoModel getCongregacao() { return congregacao; }
    public void setCongregacao(CongregacaoModel congregacao) { this.congregacao = congregacao; }
    public AreaModel getArea() { return area; }
    public void setArea(AreaModel area) { this.area = area; }
    public LocalDate getDataPrestacao() { return dataPrestacao; }
    public void setDataPrestacao(LocalDate dataPrestacao) { this.dataPrestacao = dataPrestacao; }
    public int getQuantidadeFolhas() { return quantidadeFolhas; }
    public void setQuantidadeFolhas(int quantidadeFolhas) { this.quantidadeFolhas = quantidadeFolhas; }
    public BigDecimal getValorUnitario() { return valorUnitario; }
    public void setValorUnitario(BigDecimal valorUnitario) { this.valorUnitario = valorUnitario; }
    public BigDecimal getValorTotal() { return valorTotal; }
    public void setValorTotal(BigDecimal valorTotal) { this.valorTotal = valorTotal; }
    public boolean isFinalizaTalao() { return finalizaTalao; }
    public void setFinalizaTalao(boolean finalizaTalao) { this.finalizaTalao = finalizaTalao; }
    public OrigemPrestacao getOrigem() { return origem; }
    public void setOrigem(OrigemPrestacao origem) { this.origem = origem; }
    public UUID getImportacaoId() { return importacaoId; }
    public void setImportacaoId(UUID importacaoId) { this.importacaoId = importacaoId; }
    public String getObservacoes() { return observacoes; }
    public void setObservacoes(String observacoes) { this.observacoes = observacoes; }
    public UsuarioModel getRegistradoPor() { return registradoPor; }
    public void setRegistradoPor(UsuarioModel registradoPor) { this.registradoPor = registradoPor; }
    public LocalDateTime getRegistradoEm() { return registradoEm; }
    public void setRegistradoEm(LocalDateTime registradoEm) { this.registradoEm = registradoEm; }
    public boolean isEstornada() { return estornada; }
    public LocalDateTime getEstornadaEm() { return estornadaEm; }
    public UsuarioModel getEstornadaPor() { return estornadaPor; }
    public String getMotivoEstorno() { return motivoEstorno; }
}
