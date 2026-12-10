package Api.Missoes.services;

import Api.Missoes.models.CadastroApoioModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.UUID;

/** Áreas e congregações: nome único sem diferenciar maiúsculas; não são excluídas, só inativadas. */
public interface CadastroApoioService<T extends CadastroApoioModel> {

    Page<T> listar(Specification<T> filtro, Pageable pageable);

    T buscarPorId(UUID id);

    /** Para vincular a um agente: precisa existir e estar ativa (422 se inativa). */
    T buscarAtivo(UUID id);

    T criar(String nome);

    T atualizar(UUID id, long versaoEsperada, String nome);

    T alterarAtivo(UUID id, boolean ativo);
}
