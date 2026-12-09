package Api.Missoes.services;

import Api.Missoes.configs.security.TokenJwt;
import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.models.UsuarioModel;

import java.util.UUID;

public interface UsuarioService {

    UsuarioModel buscarPorId(UUID usuarioId);

    /** Usuário da requisição atual (sempre lido do banco a partir do token). */
    UsuarioModel buscarAutenticado();

    /** Troca a própria senha. Exige a senha atual e derruba todas as sessões do usuário. */
    void alterarPropriaSenha(SenhaRecordDto dto);

    /** "Sair": encerra somente a sessão (token) usada na requisição. */
    void encerrarSessao(TokenJwt.IdentidadeToken identidade);
}
