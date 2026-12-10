package Api.Missoes.models;

import Api.Missoes.utils.Relogio;
import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Version;

import java.io.Serial;
import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.UUID;

/** Base de áreas e congregações: só nome e situação. A chave fica em cada subclasse (coluna própria). */
@MappedSuperclass
public abstract class CadastroApoioModel implements Serializable {

    @Serial
    private static final long serialVersionUID = 1L;

    @Column(nullable = false, length = 120)
    private String nome;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private LocalDateTime criadoEm;

    @Column(name = "atualizado_em", nullable = false)
    private LocalDateTime atualizadoEm;

    @Version
    @Column(nullable = false)
    private long versao;

    public abstract UUID getId();

    @PrePersist
    void aoCriar() {
        criadoEm = Relogio.agora();
        atualizadoEm = criadoEm;
    }

    @PreUpdate
    void aoAlterar() {
        atualizadoEm = Relogio.agora();
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public long getVersao() {
        return versao;
    }
}
