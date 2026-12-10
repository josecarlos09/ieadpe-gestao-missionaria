package Api.Missoes.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Planilha enviada para importação: arquivo, colunas detectadas, mapeamento e contagens da validação. */
@Entity
@Table(name = "tb_importacao")
@Getter
@Setter
public class ImportacaoModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "importacao_id")
    private UUID importacaoId;

    private String tipo;

    @Column(name = "arquivo_nome", nullable = false)
    private String arquivoNome;

    @Column(name = "arquivo_hash", nullable = false)
    private String arquivoHash;

    @Basic(fetch = FetchType.LAZY)
    @Column(nullable = false)
    private byte[] arquivo;

    private String situacao;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private List<String> colunas;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private Map<String, String> mapeamento;

    @Column(name = "linhas_total")
    private int linhasTotal;
    @Column(name = "linhas_validas")
    private int linhasValidas;
    @Column(name = "linhas_duplicadas")
    private int linhasDuplicadas;
    @Column(name = "linhas_erro")
    private int linhasErro;
    @Column(name = "linhas_importadas")
    private int linhasImportadas;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "usuario_id")
    private UsuarioModel usuario;

    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    @Column(name = "concluido_em")
    private LocalDateTime concluidoEm;

    @Version
    private long versao;
}
