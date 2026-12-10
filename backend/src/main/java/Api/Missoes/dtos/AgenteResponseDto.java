package Api.Missoes.dtos;

import Api.Missoes.enums.SituacaoAgente;
import Api.Missoes.models.AgenteModel;

import java.time.LocalDate;
import java.util.UUID;

public record AgenteResponseDto(UUID id, String nome, String cpf, String telefone, String email,
                                Referencia congregacao, Referencia area, SituacaoAgente situacao,
                                LocalDate dataCadastro, String observacoes, String usuarioLogin,
                                long quantidadeTaloesComAgente, long versao) {

    public record Referencia(UUID id, String nome) {
    }

    public static AgenteResponseDto de(AgenteModel a) {
        return new AgenteResponseDto(a.getAgenteId(), a.getNome(), a.getCpf(), a.getTelefone(), a.getEmail(),
                new Referencia(a.getCongregacao().getId(), a.getCongregacao().getNome()),
                new Referencia(a.getArea().getId(), a.getArea().getNome()), a.getSituacao(), a.getDataCadastro(),
                a.getObservacoes(), a.getUsuario() == null ? null : a.getUsuario().getLogin(),
                a.getQuantidadeTaloesComAgente(), a.getVersao());
    }
}
