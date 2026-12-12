package Api.Missoes.services;

import Api.Missoes.dtos.FiltroPrestacoes;
import Api.Missoes.dtos.RegistrarPrestacaoRecordDto;
import Api.Missoes.dtos.TotalPrestacoesResponseDto;
import Api.Missoes.models.PrestacaoContasModel;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;
import java.util.UUID;

/**
 * Prestação de contas: o que o agente trouxe de cada talão. Não existe estorno: lançada errada, a prestação é excluída
 * e lançada de novo.
 */
public interface PrestacaoService {

    /** Grava todos os itens ou nenhum. Itens com "acabou" finalizam o talão. */
    List<PrestacaoContasModel> registrar(RegistrarPrestacaoRecordDto dto);

    /** Apaga a prestação (com auditoria). Se ela finalizou o talão, o talão volta a ficar com o agente. */
    void excluir(UUID prestacaoId);

    PrestacaoContasModel buscarPorId(UUID prestacaoId);

    Page<PrestacaoContasModel> listar(FiltroPrestacoes filtro, Pageable pageable);

    /** Lista inteira (para extratos e relatórios), em ordem de data. */
    List<PrestacaoContasModel> todas(FiltroPrestacoes filtro);

    /** Soma das prestações do filtro. */
    TotalPrestacoesResponseDto total(FiltroPrestacoes filtro);

    List<PrestacaoContasModel> doTalao(UUID talaoId);
}
