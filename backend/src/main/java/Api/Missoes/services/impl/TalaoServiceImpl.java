package Api.Missoes.services.impl;

import Api.Missoes.dtos.TalaoRecordDto;
import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.DuplicidadeException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.exceptions.VersaoDesatualizadaException;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.AssociacaoTalaoModel;
import Api.Missoes.models.TalaoModel;
import Api.Missoes.repositorys.AssociacaoTalaoRepository;
import Api.Missoes.repositorys.TalaoRepository;
import Api.Missoes.services.AgenteService;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.TalaoService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TalaoServiceImpl implements TalaoService {

    private static final String ENTIDADE = "TALAO";

    private final TalaoRepository repositorio;
    private final AssociacaoTalaoRepository associacoes;
    private final AgenteService agentes;
    private final UsuarioService usuarios;
    private final AuditoriaService auditoria;

    public TalaoServiceImpl(TalaoRepository repositorio, AssociacaoTalaoRepository associacoes, AgenteService agentes,
                            UsuarioService usuarios, AuditoriaService auditoria) {
        this.repositorio = repositorio;
        this.associacoes = associacoes;
        this.agentes = agentes;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TalaoModel> listar(Specification<TalaoModel> filtro, Pageable pageable) {
        return repositorio.findAll(filtro, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public TalaoModel buscarPorId(UUID talaoId) {
        return repositorio.findById(talaoId).orElseThrow(TalaoServiceImpl::naoEncontrado);
    }

    @Override
    @Transactional
    public TalaoModel criar(TalaoRecordDto dto) {
        String numero = dto.numero().trim();
        BigDecimal valor = dto.valorFace().setScale(2);
        if (repositorio.existsByNumeroAndValorFace(numero, valor)) {
            throw duplicado(numero, valor);
        }
        TalaoModel talao = new TalaoModel();
        talao.setNumero(numero);
        talao.setValorFace(valor);
        talao.setObservacoes(vazioParaNulo(dto.observacoes()));
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(OperacaoAuditoria.TALAO_CRIADO, ENTIDADE, talao.getTalaoId(), null, retrato(talao));
        return talao;
    }

    @Override
    @Transactional
    public TalaoModel atualizar(UUID talaoId, long versaoEsperada, TalaoRecordDto dto) {
        TalaoModel talao = buscarPorId(talaoId);
        if (talao.getVersao() != versaoEsperada) {
            throw new VersaoDesatualizadaException("talão", versaoEsperada, talao.getVersao());
        }
        String numero = dto.numero().trim();
        BigDecimal valor = dto.valorFace().setScale(2);
        boolean mudaIdentificacao = !numero.equals(talao.getNumero()) || valor.compareTo(talao.getValorFace()) != 0;
        if (mudaIdentificacao) {
            if (associacoes.existsByTalaoTalaoId(talaoId)) {
                throw new ConflitoEstadoException("Número e valor não podem mudar depois que o talão foi entregue "
                        + "a um agente.");
            }
            if (repositorio.existsByNumeroAndValorFaceAndTalaoIdNot(numero, valor, talaoId)) {
                throw duplicado(numero, valor);
            }
        }
        Map<String, Object> antes = retrato(talao);
        talao.setNumero(numero);
        talao.setValorFace(valor);
        talao.setObservacoes(vazioParaNulo(dto.observacoes()));
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(OperacaoAuditoria.TALAO_ALTERADO, ENTIDADE, talaoId, antes, retrato(talao));
        return talao;
    }

    @Override
    @Transactional
    public TalaoModel alterarAtivo(UUID talaoId, boolean ativo) {
        TalaoModel talao = travar(talaoId);
        SituacaoTalao destino = ativo ? SituacaoTalao.DISPONIVEL : SituacaoTalao.INATIVO;
        if (talao.getSituacao() == destino) {
            return talao;
        }
        SituacaoTalao origem = ativo ? SituacaoTalao.INATIVO : SituacaoTalao.DISPONIVEL;
        if (talao.getSituacao() != origem) {
            throw new ConflitoEstadoException(ativo ? "Só um talão inativo pode ser reativado."
                    : "Só um talão disponível (que não está com agente nem foi finalizado) pode ser inativado.");
        }
        talao.setSituacao(destino);
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(ativo ? OperacaoAuditoria.TALAO_REATIVADO : OperacaoAuditoria.TALAO_INATIVADO, ENTIDADE,
                talaoId, Map.of("situacao", origem), Map.of("situacao", destino));
        return talao;
    }

    @Override
    @Transactional
    public TalaoModel associar(UUID talaoId, UUID agenteId, boolean transferir) {
        TalaoModel talao = travar(talaoId);
        AgenteModel agente = agentes.buscarPorId(agenteId);
        if (!agente.ativo()) {
            throw new RegraNegocioException("O agente " + agente.getNome() + " está inativo.");
        }
        var agora = Relogio.agora();
        OperacaoAuditoria operacao = OperacaoAuditoria.TALAO_ASSOCIADO;
        Map<String, Object> antes = retrato(talao);
        switch (talao.getSituacao()) {
            case DISPONIVEL -> { }
            case COM_AGENTE -> {
                AgenteModel atual = talao.getAgenteAtual();
                if (atual.getAgenteId().equals(agenteId)) {
                    throw new ConflitoEstadoException("O talão já está com " + atual.getNome() + ".");
                }
                if (!transferir) {
                    throw new ConflitoEstadoException("O talão está com " + atual.getNome()
                            + ". Para passá-lo a outro agente, use Transferir.");
                }
                fecharAberta(talaoId, MotivoFimAssociacao.TRANSFERENCIA, agora);
                operacao = OperacaoAuditoria.TALAO_TRANSFERIDO;
            }
            case FINALIZADO -> throw new ConflitoEstadoException("O talão foi finalizado e não pode ser entregue.");
            case INATIVO -> throw new ConflitoEstadoException("O talão está inativo. Reative-o antes de entregar.");
        }
        AssociacaoTalaoModel nova = new AssociacaoTalaoModel();
        nova.setTalao(talao);
        nova.setAgente(agente);
        nova.setInicio(agora);
        nova.setResponsavel(usuarios.buscarAutenticado());
        associacoes.saveAndFlush(nova);
        talao.setSituacao(SituacaoTalao.COM_AGENTE);
        talao.setAgenteAtual(agente);
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(operacao, ENTIDADE, talaoId, antes, retrato(talao));
        return talao;
    }

    @Override
    @Transactional
    public TalaoModel encerrarAssociacao(UUID talaoId, MotivoFimAssociacao motivo) {
        if (motivo == MotivoFimAssociacao.TRANSFERENCIA) {
            throw new RegraNegocioException("Para transferir, entregue o talão ao novo agente com Transferir.");
        }
        TalaoModel talao = travar(talaoId);
        if (talao.getSituacao() != SituacaoTalao.COM_AGENTE) {
            throw new ConflitoEstadoException("O talão não está com nenhum agente.");
        }
        Map<String, Object> antes = retrato(talao);
        fecharAberta(talaoId, motivo, Relogio.agora());
        talao.setAgenteAtual(null);
        talao.setSituacao(motivo == MotivoFimAssociacao.FINALIZACAO ? SituacaoTalao.FINALIZADO : SituacaoTalao.DISPONIVEL);
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(motivo == MotivoFimAssociacao.FINALIZACAO ? OperacaoAuditoria.TALAO_FINALIZADO
                : OperacaoAuditoria.TALAO_DEVOLVIDO, ENTIDADE, talaoId, antes, retrato(talao));
        return talao;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssociacaoTalaoModel> historico(UUID talaoId) {
        buscarPorId(talaoId);
        return associacoes.findByTalaoTalaoIdOrderByInicioDescAssociacaoIdDesc(talaoId);
    }

    @Override
    @Transactional
    public void excluir(UUID talaoId) {
        TalaoModel talao = travar(talaoId);
        if (associacoes.existsByTalaoTalaoId(talaoId)) {
            throw new ConflitoEstadoException("O talão já foi entregue a agentes e não pode ser excluído. "
                    + "Inative-o, se estiver disponível.");
        }
        Map<String, Object> antes = retrato(talao);
        repositorio.delete(talao);
        repositorio.flush();
        auditoria.registrar(OperacaoAuditoria.TALAO_EXCLUIDO, ENTIDADE, talaoId, antes, null);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TalaoModel> listarDoAgente(UUID agenteId, SituacaoTalao situacao, Pageable pageable) {
        return repositorio.doAgente(agenteId, situacao, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public TalaoModel buscarDoAgente(UUID talaoId, UUID agenteId) {
        if (!associacoes.existsByTalaoTalaoIdAndAgenteAgenteId(talaoId, agenteId)) {
            throw naoEncontrado();
        }
        return buscarPorId(talaoId);
    }

    @Override
    @Transactional
    public TalaoModel travarComAgente(UUID talaoId, UUID agenteId) {
        TalaoModel talao = travar(talaoId);
        if (talao.getSituacao() != SituacaoTalao.COM_AGENTE
                || !talao.getAgenteAtual().getAgenteId().equals(agenteId)) {
            String onde = switch (talao.getSituacao()) {
                case COM_AGENTE -> "está com " + talao.getAgenteAtual().getNome();
                case FINALIZADO -> "já foi finalizado";
                case DISPONIVEL -> "está no estoque";
                case INATIVO -> "está inativo";
            };
            throw new ConflitoEstadoException("O talão nº " + talao.getNumero() + " " + onde
                    + ". Só se presta contas de talão que está com o agente.");
        }
        return talao;
    }

    @Override
    @Transactional
    public void reabrir(UUID talaoId, AgenteModel agente) {
        TalaoModel talao = travar(talaoId);
        if (talao.getSituacao() != SituacaoTalao.FINALIZADO) {
            return;
        }
        Map<String, Object> antes = retrato(talao);
        AssociacaoTalaoModel nova = new AssociacaoTalaoModel();
        nova.setTalao(talao);
        nova.setAgente(agente);
        nova.setInicio(Relogio.agora());
        nova.setResponsavel(usuarios.buscarAutenticado());
        associacoes.saveAndFlush(nova);
        talao.setSituacao(SituacaoTalao.COM_AGENTE);
        talao.setAgenteAtual(agente);
        talao = repositorio.saveAndFlush(talao);
        auditoria.registrar(OperacaoAuditoria.TALAO_REABERTO, ENTIDADE, talaoId, antes, retrato(talao));
    }

    private TalaoModel travar(UUID talaoId) {
        return repositorio.travar(talaoId).orElseThrow(TalaoServiceImpl::naoEncontrado);
    }

    private void fecharAberta(UUID talaoId, MotivoFimAssociacao motivo, java.time.LocalDateTime agora) {
        AssociacaoTalaoModel aberta = associacoes.findByTalaoTalaoIdAndFimIsNull(talaoId)
                .orElseThrow(() -> new ConflitoEstadoException("O talão não tem entrega em aberto."));
        aberta.setFim(agora);
        aberta.setMotivoFim(motivo);
        associacoes.saveAndFlush(aberta);
    }

    private static NotFoundException naoEncontrado() {
        return new NotFoundException("Talão não encontrado.");
    }

    private static DuplicidadeException duplicado(String numero, BigDecimal valor) {
        return new DuplicidadeException("numero", "Já existe o talão nº " + numero + " de R$ "
                + valor.stripTrailingZeros().toPlainString() + ".");
    }

    private static String vazioParaNulo(String texto) {
        return texto == null || texto.isBlank() ? null : texto.trim();
    }

    private static Map<String, Object> retrato(TalaoModel t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("numero", t.getNumero());
        m.put("valorFace", t.getValorFace());
        m.put("situacao", t.getSituacao());
        m.put("agente", t.getAgenteAtual() == null ? null : t.getAgenteAtual().getNome());
        m.put("observacoes", t.getObservacoes());
        return m;
    }
}
