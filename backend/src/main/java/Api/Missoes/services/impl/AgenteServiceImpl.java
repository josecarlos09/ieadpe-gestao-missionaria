package Api.Missoes.services.impl;

import Api.Missoes.dtos.AcessoAgenteRecordDto;
import Api.Missoes.dtos.AgenteRecordDto;
import Api.Missoes.dtos.StatusUsuarioRecordDto;
import Api.Missoes.dtos.UsuarioRecordDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.SituacaoAgente;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.DuplicidadeException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.exceptions.VersaoDesatualizadaException;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.repositorys.AgenteRepository;
import Api.Missoes.services.AgenteService;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.validates.CpfConstraintImpl;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Service
public class AgenteServiceImpl implements AgenteService {

    private static final String ENTIDADE = "AGENTE";

    private final AgenteRepository repositorio;
    private final AreaServiceImpl areas;
    private final CongregacaoServiceImpl congregacoes;
    private final UsuarioService usuarios;
    private final AuditoriaService auditoria;

    public AgenteServiceImpl(AgenteRepository repositorio, AreaServiceImpl areas, CongregacaoServiceImpl congregacoes,
                             UsuarioService usuarios, AuditoriaService auditoria) {
        this.repositorio = repositorio;
        this.areas = areas;
        this.congregacoes = congregacoes;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AgenteModel> listar(Specification<AgenteModel> filtro, Pageable pageable) {
        return repositorio.findAll(filtro, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public AgenteModel buscarPorId(UUID agenteId) {
        return repositorio.findById(agenteId).orElseThrow(() -> new NotFoundException("Agente não encontrado."));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AgenteModel> buscarPorUsuario(UUID usuarioId) {
        return repositorio.findByUsuarioUsuarioId(usuarioId);
    }

    @Override
    @Transactional
    public AgenteModel criar(AgenteRecordDto dto) {
        String cpf = CpfConstraintImpl.somenteDigitos(dto.cpf());
        if (cpf != null && repositorio.existsByCpf(cpf)) {
            throw cpfDuplicado();
        }
        AgenteModel agente = new AgenteModel();
        aplicar(agente, dto, cpf);
        if (dto.dataCadastro() != null) {
            agente.setDataCadastro(dto.dataCadastro());
        }
        if (dto.acesso() != null) {
            agente.setUsuario(usuarios.criar(new UsuarioRecordDto(dto.acesso().login().trim(), agente.getNome(),
                    agente.getEmail(), PerfilUsuario.AGENTE, dto.acesso().senha())));
        }
        agente = repositorio.saveAndFlush(agente);
        auditoria.registrar(OperacaoAuditoria.AGENTE_CRIADO, ENTIDADE, agente.getAgenteId(), null, retrato(agente));
        return agente;
    }

    @Override
    @Transactional
    public AgenteModel atualizar(UUID agenteId, long versaoEsperada, AgenteRecordDto dto) {
        AgenteModel agente = buscarPorId(agenteId);
        if (agente.getVersao() != versaoEsperada) {
            throw new VersaoDesatualizadaException("agente", versaoEsperada, agente.getVersao());
        }
        String cpf = CpfConstraintImpl.somenteDigitos(dto.cpf());
        if (cpf != null && repositorio.existsByCpfAndAgenteIdNot(cpf, agenteId)) {
            throw cpfDuplicado();
        }
        Map<String, Object> antes = retrato(agente);
        aplicar(agente, dto, cpf);
        if (dto.dataCadastro() != null) {
            agente.setDataCadastro(dto.dataCadastro());
        }
        agente = repositorio.saveAndFlush(agente);
        auditoria.registrar(OperacaoAuditoria.AGENTE_ALTERADO, ENTIDADE, agenteId, antes, retrato(agente));
        return agente;
    }

    @Override
    @Transactional
    public AgenteModel alterarSituacao(UUID agenteId, SituacaoAgente situacao) {
        AgenteModel agente = buscarPorId(agenteId);
        if (agente.getSituacao() == situacao) {
            return agente;
        }
        if (situacao == SituacaoAgente.INATIVO && repositorio.contarTaloesComAgente(agenteId) > 0) {
            throw new ConflitoEstadoException("O agente ainda está com talões. Devolva ou transfira os talões "
                    + "antes de inativá-lo.");
        }
        agente.setSituacao(situacao);
        if (agente.getUsuario() != null) {
            usuarios.alterarStatus(agente.getUsuario().getUsuarioId(), new StatusUsuarioRecordDto(
                    situacao == SituacaoAgente.ATIVO ? StatusUsuario.ATIVO : StatusUsuario.INATIVO));
        }
        agente = repositorio.saveAndFlush(agente);
        auditoria.registrar(situacao == SituacaoAgente.ATIVO ? OperacaoAuditoria.AGENTE_REATIVADO
                : OperacaoAuditoria.AGENTE_INATIVADO, ENTIDADE, agenteId, null, Map.of("situacao", situacao));
        return agente;
    }

    @Override
    @Transactional
    public AgenteModel criarAcesso(UUID agenteId, AcessoAgenteRecordDto dto) {
        AgenteModel agente = buscarPorId(agenteId);
        if (agente.getUsuario() != null) {
            throw new ConflitoEstadoException("Este agente já tem acesso ao sistema (login "
                    + agente.getUsuario().getLogin() + ").");
        }
        agente.setUsuario(usuarios.criar(new UsuarioRecordDto(dto.login().trim(), agente.getNome(), agente.getEmail(),
                PerfilUsuario.AGENTE, dto.senha())));
        agente = repositorio.saveAndFlush(agente);
        auditoria.registrar(OperacaoAuditoria.AGENTE_ACESSO_CRIADO, ENTIDADE, agenteId, null,
                Map.of("login", agente.getUsuario().getLogin()));
        return agente;
    }

    @Override
    @Transactional
    public void excluir(UUID agenteId) {
        AgenteModel agente = buscarPorId(agenteId);
        if (repositorio.possuiHistorico(agenteId)) {
            throw new ConflitoEstadoException("O agente tem histórico de talões e não pode ser excluído. "
                    + "Inative o cadastro.");
        }
        Map<String, Object> antes = retrato(agente);
        if (agente.getUsuario() != null && agente.getUsuario().ativo()) {
            usuarios.alterarStatus(agente.getUsuario().getUsuarioId(), new StatusUsuarioRecordDto(StatusUsuario.INATIVO));
        }
        repositorio.delete(agente);
        repositorio.flush();
        auditoria.registrar(OperacaoAuditoria.AGENTE_EXCLUIDO, ENTIDADE, agenteId, antes, null);
    }

    private void aplicar(AgenteModel agente, AgenteRecordDto dto, String cpf) {
        agente.setNome(CadastroApoioServiceBase.normalizar(dto.nome()));
        agente.setCpf(cpf);
        agente.setTelefone(vazioParaNulo(dto.telefone()));
        agente.setEmail(vazioParaNulo(dto.email()));
        agente.setObservacoes(vazioParaNulo(dto.observacoes()));
        if (agente.getCongregacao() == null || !agente.getCongregacao().getId().equals(dto.congregacaoId())) {
            agente.setCongregacao(congregacoes.buscarAtivo(dto.congregacaoId()));
        }
        // A área do agente é a da congregação; só congregações antigas ainda sem área aceitam qualquer área.
        var areaDaCongregacao = agente.getCongregacao().getArea();
        if (areaDaCongregacao != null && !areaDaCongregacao.getId().equals(dto.areaId())) {
            throw new RegraNegocioException("A congregação \"" + agente.getCongregacao().getNome()
                    + "\" pertence à área \"" + areaDaCongregacao.getNome() + "\".");
        }
        if (agente.getArea() == null || !agente.getArea().getId().equals(dto.areaId())) {
            agente.setArea(areas.buscarAtivo(dto.areaId()));
        }
    }

    private static String vazioParaNulo(String texto) {
        return texto == null || texto.isBlank() ? null : texto.trim();
    }

    private static DuplicidadeException cpfDuplicado() {
        return new DuplicidadeException("cpf", "Já existe um agente com este CPF.");
    }

    private static Map<String, Object> retrato(AgenteModel a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("nome", a.getNome());
        m.put("cpf", a.getCpf() == null ? null : "***" + a.getCpf().substring(8));
        m.put("telefone", a.getTelefone());
        m.put("email", a.getEmail());
        m.put("congregacao", a.getCongregacao().getNome());
        m.put("area", a.getArea().getNome());
        m.put("situacao", a.getSituacao());
        return m;
    }
}
