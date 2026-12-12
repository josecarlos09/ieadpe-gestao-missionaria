package Api.Missoes.services;

import Api.Missoes.models.CadastroApoioModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.UUID;

/**
 * Áreas e congregações: nome único sem diferenciar maiúsculas. Só são excluídas quando nada as usa; em uso, são
 * inativadas (somem das opções de cadastro, mas continuam no histórico).
 */
public interface CadastroApoioService<T extends CadastroApoioModel> {

    Page<T> listar(Specification<T> filtro, Pageable pageable);

    T buscarPorId(UUID id);

    /** Para vincular a um agente: precisa existir e estar ativa (422 se inativa). */
    T buscarAtivo(UUID id);

    T criar(String nome);

    T atualizar(UUID id, long versaoEsperada, String nome);

    T alterarAtivo(UUID id, boolean ativo);

    /** Exclui de vez; 409 se algum agente, prestação ou congregação usa o registro. */
    void excluir(UUID id);
}
