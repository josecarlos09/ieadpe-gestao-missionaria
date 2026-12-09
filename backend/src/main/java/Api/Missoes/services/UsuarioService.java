package Api.Missoes.services;

import Api.Missoes.configs.security.TokenJwt;
import Api.Missoes.dtos.NovaSenhaRecordDto;
import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.dtos.StatusUsuarioRecordDto;
import Api.Missoes.dtos.UsuarioRecordDto;
import Api.Missoes.models.UsuarioModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.util.UUID;

public interface UsuarioService {

    UsuarioModel buscarPorId(UUID usuarioId);

    /** Usuário da requisição atual (sempre lido do banco a partir do token). */
    UsuarioModel buscarAutenticado();

    /** Troca a própria senha. Exige a senha atual e derruba todas as sessões do usuário. */
    void alterarPropriaSenha(SenhaRecordDto dto);

    /** "Sair": encerra somente a sessão (token) usada na requisição. */
    void encerrarSessao(TokenJwt.IdentidadeToken identidade);

    Page<UsuarioModel> listar(Specification<UsuarioModel> filtro, Pageable pageable);

    /** Cadastro feito por perfil administrativo. Login único sem diferenciar maiúsculas. */
    UsuarioModel criar(UsuarioRecordDto dto);

    /**
     * Altera login, nome, e-mail e perfil. {@code versaoEsperada} vem do If-Match. Ninguém altera o próprio perfil;
     * um ADMIN só deixa de ser ADMIN se houver outro ADMIN ativo. Mudança de perfil derruba as sessões do alterado.
     */
    UsuarioModel atualizar(UUID usuarioId, long versaoEsperada, UsuarioRecordDto dto);

    /** Ativa ou inativa. Ninguém altera a própria situação; o último ADMIN ativo não é inativado. */
    UsuarioModel alterarStatus(UUID usuarioId, StatusUsuarioRecordDto dto);

    /** Redefine a senha de outro usuário (a própria é trocada em Minha conta, com a senha atual). */
    void redefinirSenha(UUID usuarioId, NovaSenhaRecordDto dto);
}
