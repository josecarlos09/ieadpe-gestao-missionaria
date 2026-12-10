package Api.Missoes.services.impl;

import Api.Missoes.documents.ExtratoTalaoDocument;
import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AssociacaoTalaoModel;
import Api.Missoes.models.TalaoModel;
import Api.Missoes.services.ExtratoTalaoService;
import Api.Missoes.services.MeService;
import Api.Missoes.services.TalaoService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class ExtratoTalaoServiceImpl implements ExtratoTalaoService {

    private final TalaoService taloes;
    private final MeService me;
    private final UsuarioService usuarios;
    private final ExtratoTalaoDocument documento;
    private final Api.Missoes.services.PrestacaoService prestacoes;

    public ExtratoTalaoServiceImpl(TalaoService taloes, MeService me, UsuarioService usuarios,
                                   ExtratoTalaoDocument documento, Api.Missoes.services.PrestacaoService prestacoes) {
        this.prestacoes = prestacoes;
        this.taloes = taloes;
        this.me = me;
        this.usuarios = usuarios;
        this.documento = documento;
    }

    @Override
    @Transactional(readOnly = true)
    public Arquivo extrato(UUID talaoId) {
        TalaoModel talao = taloes.buscarPorId(talaoId);
        return gerar(talao, talao.getAgenteAtual(), taloes.historico(talaoId), null, true);
    }

    @Override
    @Transactional(readOnly = true)
    public Arquivo meuExtrato(UUID talaoId) {
        TalaoModel talao = me.talaoParaExtrato(talaoId);
        AgenteModel eu = me.meuAgente();
        return gerar(talao, eu, me.minhasAssociacoes(talaoId), eu.getAgenteId(), false);
    }

    /**
     * @param soDoAgente no extrato do agente, só as prestações dele
     * @param comResponsavel quem registrou a entrega é dado interno: só no extrato da coordenação
     */
    private Arquivo gerar(TalaoModel t, AgenteModel agente, List<AssociacaoTalaoModel> historico, UUID soDoAgente,
                          boolean comResponsavel) {
        var entregas = historico.stream().map(a -> new ExtratoTalaoDocument.Entrega(a.getAgente().getNome(),
                a.getInicio(), a.getFim(), motivo(a.getMotivoFim()),
                !comResponsavel || a.getResponsavel() == null ? null : a.getResponsavel().getNome())).toList();
        var lancamentos = prestacoes.doTalao(t.getTalaoId()).stream()
                .filter(p -> soDoAgente == null || p.getAgente().getAgenteId().equals(soDoAgente))
                .map(p -> new ExtratoTalaoDocument.Prestacao(p.getDataPrestacao(), p.getAgente().getNome(),
                        p.getQuantidadeFolhas(), p.getValorTotal(), p.isEstornada()))
                .toList();
        var dados = new ExtratoTalaoDocument.Dados(t.getNumero(), t.getValorFace(), situacao(t.getSituacao()),
                agente == null ? null : agente.getNome(),
                agente == null ? null : agente.getCongregacao().getNome(),
                agente == null ? null : agente.getArea().getNome(), t.getObservacoes(), entregas, lancamentos,
                usuarios.buscarAutenticado().getNome(), Relogio.agora());
        String nome = "talao-" + t.getNumero() + "-" + t.getValorFace().stripTrailingZeros().toPlainString() + ".pdf";
        return new Arquivo(nome, documento.gerar(dados));
    }

    static String motivo(MotivoFimAssociacao m) {
        if (m == null) {
            return "Em andamento";
        }
        return switch (m) {
            case DEVOLUCAO -> "Devolvido";
            case TRANSFERENCIA -> "Transferido";
            case FINALIZACAO -> "Finalizado";
        };
    }

    static String situacao(SituacaoTalao s) {
        return switch (s) {
            case DISPONIVEL -> "Disponível";
            case COM_AGENTE -> "Com agente";
            case FINALIZADO -> "Finalizado";
            case INATIVO -> "Inativo";
        };
    }
}
