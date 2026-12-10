package Api.Missoes.models;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Uma linha da planilha, com os valores lidos pelo mapeamento e o resultado da validação. */
@Entity
@Table(name = "tb_importacao_linha")
@Getter
@Setter
public class ImportacaoLinhaModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "linha_id")
    private UUID linhaId;

    @Column(name = "importacao_id", nullable = false)
    private UUID importacaoId;

    @Column(name = "numero_linha", nullable = false)
    private int numeroLinha;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private Map<String, String> dados;

    private String situacao;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb", nullable = false)
    private List<String> mensagens;
}
