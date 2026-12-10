package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.DuplicidadeException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.exceptions.VersaoDesatualizadaException;
import Api.Missoes.models.CadastroApoioModel;
import Api.Missoes.repositorys.CadastroApoioRepository;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.CadastroApoioService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

abstract class CadastroApoioServiceBase<T extends CadastroApoioModel> implements CadastroApoioService<T> {

    private final CadastroApoioRepository<T> repositorio;
    private final AuditoriaService auditoria;
    private final Supplier<T> fabrica;
    private final String entidade;
    private final String rotulo;
    private final OperacaoAuditoria criada;
    private final OperacaoAuditoria alterada;

    CadastroApoioServiceBase(CadastroApoioRepository<T> repositorio, AuditoriaService auditoria, Supplier<T> fabrica,
                             String entidade, String rotulo, OperacaoAuditoria criada, OperacaoAuditoria alterada) {
        this.repositorio = repositorio;
        this.auditoria = auditoria;
        this.fabrica = fabrica;
        this.entidade = entidade;
        this.rotulo = rotulo;
        this.criada = criada;
        this.alterada = alterada;
    }

    /** Remove espaços das pontas e colapsa os internos ("  Vila   Nova " → "Vila Nova"). */
    static String normalizar(String nome) {
        return nome == null ? null : nome.trim().replaceAll("\\s+", " ");
    }

    @Override
    @Transactional(readOnly = true)
    public Page<T> listar(Specification<T> filtro, Pageable pageable) {
        return repositorio.findAll(filtro, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public T buscarPorId(UUID id) {
        return repositorio.findById(id).orElseThrow(() -> new NotFoundException(capitalizado() + " não encontrada."));
    }

    @Override
    @Transactional(readOnly = true)
    public T buscarAtivo(UUID id) {
        T registro = buscarPorId(id);
        if (!registro.isAtivo()) {
            throw new RegraNegocioException("A " + rotulo + " \"" + registro.getNome() + "\" está inativa.");
        }
        return registro;
    }

    @Override
    @Transactional
    public T criar(String nome) {
        String n = normalizar(nome);
        if (repositorio.existsByNomeIgnoreCase(n)) {
            throw duplicado(n);
        }
        T registro = fabrica.get();
        registro.setNome(n);
        registro = repositorio.saveAndFlush(registro);
        auditoria.registrar(criada, entidade, registro.getId(), null, Map.of("nome", n));
        return registro;
    }

    @Override
    @Transactional
    public T atualizar(UUID id, long versaoEsperada, String nome) {
        T registro = buscarPorId(id);
        if (registro.getVersao() != versaoEsperada) {
            throw new VersaoDesatualizadaException(rotulo, versaoEsperada, registro.getVersao());
        }
        String n = normalizar(nome);
        if (repositorio.existsByNomeIgnoreCaseAndIdNot(n, id)) {
            throw duplicado(n);
        }
        String antes = registro.getNome();
        registro.setNome(n);
        registro = repositorio.saveAndFlush(registro);
        auditoria.registrar(alterada, entidade, id, Map.of("nome", antes), Map.of("nome", n));
        return registro;
    }

    @Override
    @Transactional
    public T alterarAtivo(UUID id, boolean ativo) {
        T registro = buscarPorId(id);
        if (registro.isAtivo() != ativo) {
            registro.setAtivo(ativo);
            registro = repositorio.saveAndFlush(registro);
            auditoria.registrar(alterada, entidade, id, Map.of("ativo", !ativo), Map.of("ativo", ativo));
        }
        return registro;
    }

    private DuplicidadeException duplicado(String nome) {
        return new DuplicidadeException("nome", "Já existe uma " + rotulo + " com o nome \"" + nome + "\".");
    }

    private String capitalizado() {
        return Character.toUpperCase(rotulo.charAt(0)) + rotulo.substring(1);
    }
}
