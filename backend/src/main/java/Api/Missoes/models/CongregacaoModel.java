package Api.Missoes.models;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.UUID;

@Entity
@Table(name = "tb_congregacao")
public class CongregacaoModel extends CadastroApoioModel {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "congregacao_id")
    private UUID id;

    @Override
    public UUID getId() {
        return id;
    }
}
