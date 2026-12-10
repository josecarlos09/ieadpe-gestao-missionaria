package Api.Missoes.services.impl;

import Api.Missoes.dtos.FiltroPrestacoes;
import Api.Missoes.dtos.ItemPrestacaoRecordDto;
import Api.Missoes.dtos.RegistrarPrestacaoRecordDto;
import Api.Missoes.dtos.TotalPrestacoesResponseDto;
import Api.Missoes.enums.MotivoFimAssociacao;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.PrestacaoContasModel;
import Api.Missoes.models.TalaoModel;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.PrestacaoContasRepository;
import Api.Missoes.services.AgenteService;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.PrestacaoService;
import Api.Missoes.services.TalaoService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
public class PrestacaoServiceImpl implements PrestacaoService {

    private static final String ENTIDADE = "PRESTACAO_CONTAS";

    private final PrestacaoContasRepository repositorio;
    private final TalaoService taloes;
    private final AgenteService agentes;
    private final UsuarioService usuarios;
    private final AuditoriaService auditoria;

    public PrestacaoServiceImpl(PrestacaoContasRepository repositorio, TalaoService taloes, AgenteService agentes,
                                UsuarioService usuarios, AuditoriaService auditoria) {
        this.repositorio = repositorio;
        this.taloes = taloes;
        this.agentes = agentes;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
    }

    @Override
    @Transactional
    public List<PrestacaoContasModel> registrar(RegistrarPrestacaoRecordDto dto) {
        LocalDateTime agora = Relogio.agora();
        LocalDate data = dto.dataPrestacao() == null ? agora.toLocalDate() : dto.dataPrestacao();
        if (data.isAfter(agora.toLocalDate())) {
            throw new RegraNegocioException("A data da prestação de contas não pode estar no futuro.");
        }
        AgenteModel agente = agentes.buscarPorId(dto.agenteId());
        Set<UUID> vistos = new HashSet<>();
        for (ItemPrestacaoRecordDto item : dto.itens()) {
            if (!vistos.add(item.talaoId())) {
                throw new RegraNegocioException("O mesmo talão aparece duas vezes na prestação. Some as folhas numa "
                        + "linha só.");
            }
        }
        UsuarioModel responsavel = usuarios.buscarAutenticado();
        // Trava os talões sempre na mesma ordem (por id): duas prestações simultâneas não se travam em círculo.
        Map<UUID, TalaoModel> travados = new java.util.HashMap<>();
        for (UUID id : vistos.stream().sorted().toList()) {
            travados.put(id, taloes.travarComAgente(id, agente.getAgenteId()));
        }
        List<PrestacaoContasModel> gravadas = new ArrayList<>();
        for (ItemPrestacaoRecordDto item : dto.itens()) {
            TalaoModel talao = travados.get(item.talaoId());
            PrestacaoContasModel p = new PrestacaoContasModel();
            p.setTalao(talao);
            p.setAgente(agente);
            p.setCongregacao(agente.getCongregacao());
            p.setArea(agente.getArea());
            p.setDataPrestacao(data);
            p.setQuantidadeFolhas(item.quantidadeFolhas());
            p.setValorUnitario(talao.getValorFace());
            p.setValorTotal(talao.getValorFace().multiply(BigDecimal.valueOf(item.quantidadeFolhas())));
            p.setFinalizaTalao(item.finalizaTalao());
            p.setObservacoes(item.observacoes() == null || item.observacoes().isBlank() ? null
                    : item.observacoes().trim());
            p.setRegistradoPor(responsavel);
            p.setRegistradoEm(agora);
            p = repositorio.saveAndFlush(p);
            auditoria.registrar(OperacaoAuditoria.PRESTACAO_REGISTRADA, ENTIDADE, p.getPrestacaoId(), null,
                    retrato(p));
            if (item.finalizaTalao()) {
                taloes.encerrarAssociacao(talao.getTalaoId(), MotivoFimAssociacao.FINALIZACAO);
            }
            gravadas.add(p);
        }
        return gravadas;
    }

    @Override
    @Transactional
    public PrestacaoContasModel estornar(UUID prestacaoId, String motivo) {
        PrestacaoContasModel p = repositorio.travar(prestacaoId).orElseThrow(PrestacaoServiceImpl::naoEncontrada);
        if (p.isEstornada()) {
            throw new ConflitoEstadoException("Esta prestação de contas já foi estornada.");
        }
        if (p.isFinalizaTalao() && p.getTalao().getSituacao() == Api.Missoes.enums.SituacaoTalao.FINALIZADO
                && !p.getAgente().ativo()) {
            throw new ConflitoEstadoException("Esta prestação finalizou o talão nº " + p.getTalao().getNumero()
                    + ", e o estorno o devolveria a " + p.getAgente().getNome() + ", que está inativo. Reative o "
                    + "agente antes de estornar.");
        }
        Map<String, Object> antes = retrato(p);
        p.estornar(usuarios.buscarAutenticado(), motivo.trim(), Relogio.agora());
        p = repositorio.saveAndFlush(p);
        auditoria.registrar(OperacaoAuditoria.PRESTACAO_ESTORNADA, ENTIDADE, prestacaoId, antes, retrato(p));
        if (p.isFinalizaTalao()) {
            taloes.reabrir(p.getTalao().getTalaoId(), p.getAgente());
        }
        // A entidade travada veio sem os relacionamentos: carrega aqui, ainda com a sessão aberta.
        org.hibernate.Hibernate.initialize(p.getTalao());
        org.hibernate.Hibernate.initialize(p.getAgente());
        org.hibernate.Hibernate.initialize(p.getCongregacao());
        org.hibernate.Hibernate.initialize(p.getArea());
        org.hibernate.Hibernate.initialize(p.getRegistradoPor());
        org.hibernate.Hibernate.initialize(p.getEstornadaPor());
        return p;
    }

    @Override
    @Transactional(readOnly = true)
    public PrestacaoContasModel buscarPorId(UUID prestacaoId) {
        return repositorio.findById(prestacaoId).orElseThrow(PrestacaoServiceImpl::naoEncontrada);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PrestacaoContasModel> listar(FiltroPrestacoes filtro, Pageable pageable) {
        return repositorio.findAll(especificacao(filtro), pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PrestacaoContasModel> todas(FiltroPrestacoes filtro) {
        return repositorio.findAll(especificacao(filtro).and((root, query, cb) -> {
            query.orderBy(cb.asc(root.get("dataPrestacao")), cb.asc(root.get("registradoEm")));
            return null;
        }));
    }

    @Override
    @Transactional(readOnly = true)
    public TotalPrestacoesResponseDto total(FiltroPrestacoes filtro) {
        FiltroPrestacoes validas = new FiltroPrestacoes(filtro.agenteId(), filtro.talaoId(), filtro.areaId(),
                filtro.congregacaoId(), filtro.desde(), filtro.ate(), false);
        long quantidade = 0;
        long folhas = 0;
        BigDecimal valor = BigDecimal.ZERO.setScale(2);
        for (PrestacaoContasModel p : repositorio.findAll(especificacao(validas), Sort.unsorted())) {
            quantidade++;
            folhas += p.getQuantidadeFolhas();
            valor = valor.add(p.getValorTotal());
        }
        return new TotalPrestacoesResponseDto(quantidade, folhas, valor);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PrestacaoContasModel> doTalao(UUID talaoId) {
        return repositorio.findByTalaoTalaoIdOrderByDataPrestacaoAscRegistradoEmAsc(talaoId);
    }

    private static Specification<PrestacaoContasModel> especificacao(FiltroPrestacoes f) {
        if (f.desde() != null && f.ate() != null && f.ate().isBefore(f.desde())) {
            throw new RegraNegocioException("A data final do período é anterior à inicial.");
        }
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (f.agenteId() != null) p.add(cb.equal(root.get("agente").get("agenteId"), f.agenteId()));
            if (f.talaoId() != null) p.add(cb.equal(root.get("talao").get("talaoId"), f.talaoId()));
            if (f.areaId() != null) p.add(cb.equal(root.get("area").get("id"), f.areaId()));
            if (f.congregacaoId() != null) {
                p.add(cb.equal(root.get("congregacao").get("id"), f.congregacaoId()));
            }
            if (f.desde() != null) p.add(cb.greaterThanOrEqualTo(root.get("dataPrestacao"), f.desde()));
            if (f.ate() != null) p.add(cb.lessThanOrEqualTo(root.get("dataPrestacao"), f.ate()));
            if (f.estornada() != null) p.add(cb.equal(root.get("estornada"), f.estornada()));
            return cb.and(p.toArray(Predicate[]::new));
        };
    }

    private static NotFoundException naoEncontrada() {
        return new NotFoundException("Prestação de contas não encontrada.");
    }

    private static Map<String, Object> retrato(PrestacaoContasModel p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("talao", p.getTalao().getNumero());
        m.put("agente", p.getAgente().getNome());
        m.put("dataPrestacao", p.getDataPrestacao());
        m.put("quantidadeFolhas", p.getQuantidadeFolhas());
        m.put("valorTotal", p.getValorTotal());
        m.put("finalizaTalao", p.isFinalizaTalao());
        m.put("estornada", p.isEstornada());
        m.put("motivoEstorno", p.getMotivoEstorno());
        return m;
    }
}
