package Api.Missoes.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "tb_congregacao")
public class CongregacaoModel extends CadastroApoioModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "congregacao_id")
    private UUID id;

    /** A área a que a congregação pertence. Nula só em congregações antigas que a migração V9 não deduziu. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "area_id")
    private AreaModel area;

    @Override
    public UUID getId() {
        return id;
    }

    public AreaModel getArea() {
        return area;
    }

    public void setArea(AreaModel area) {
        this.area = area;
    }
}
