package Api.Missoes.dtos;

import Api.Missoes.models.CadastroApoioModel;

import java.util.UUID;

public record CadastroApoioResponseDto(UUID id, String nome, boolean ativo, long versao) {

    public static CadastroApoioResponseDto de(CadastroApoioModel m) {
        return new CadastroApoioResponseDto(m.getId(), m.getNome(), m.isAtivo(), m.getVersao());
    }
}
