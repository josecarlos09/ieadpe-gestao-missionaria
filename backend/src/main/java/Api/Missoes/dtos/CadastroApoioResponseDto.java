package Api.Missoes.dtos;

import Api.Missoes.models.CadastroApoioModel;
import Api.Missoes.models.CongregacaoModel;

import java.util.UUID;

/**
 * Área ou congregação. {@code area}: a área da congregação (nula em área, e em congregação antiga ainda sem área);
 * {@code totalCongregacoes}: só na listagem de áreas.
 */
public record CadastroApoioResponseDto(UUID id, String nome, boolean ativo, long versao, Referencia area,
                                       Long totalCongregacoes) {

    public record Referencia(UUID id, String nome, boolean ativo) {
    }

    public static CadastroApoioResponseDto de(CadastroApoioModel m) {
        return de(m, null);
    }

    public static CadastroApoioResponseDto de(CadastroApoioModel m, Long totalCongregacoes) {
        Referencia area = m instanceof CongregacaoModel c && c.getArea() != null
                ? new Referencia(c.getArea().getId(), c.getArea().getNome(), c.getArea().isAtivo()) : null;
        return new CadastroApoioResponseDto(m.getId(), m.getNome(), m.isAtivo(), m.getVersao(), area,
                totalCongregacoes);
    }
}
