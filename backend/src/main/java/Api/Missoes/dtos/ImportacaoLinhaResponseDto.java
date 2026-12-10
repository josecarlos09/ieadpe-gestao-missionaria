package Api.Missoes.dtos;

import Api.Missoes.models.ImportacaoLinhaModel;

import java.util.List;
import java.util.Map;

public record ImportacaoLinhaResponseDto(int numeroLinha, Map<String, String> dados, String situacao,
                                         List<String> mensagens) {

    public static ImportacaoLinhaResponseDto de(ImportacaoLinhaModel l) {
        return new ImportacaoLinhaResponseDto(l.getNumeroLinha(), l.getDados(), l.getSituacao(), l.getMensagens());
    }
}
