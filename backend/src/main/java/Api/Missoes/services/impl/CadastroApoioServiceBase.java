package Api.Missoes.services.impl;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.ConflitoEstadoException;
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
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Supplier;

abstract class CadastroApoioServiceBase<T extends CadastroApoioModel> implements CadastroApoioService<T> {

    /** Quem aponta para o registro e impede a exclusão: a consulta conta as linhas com {@code :id}. */
    record Uso(String sqlContagem, String singular, String plural) {
    }

    /** Operações de auditoria do cadastro. */
    record Operacoes(OperacaoAuditoria criada, OperacaoAuditoria alterada, OperacaoAuditoria excluida) {
    }

    private final CadastroApoioRepository<T> repositorio;
    private final AuditoriaService auditoria;
    private final NamedParameterJdbcTemplate jdbc;
    private final Supplier<T> fabrica;
    private final String entidade;
    private final String rotulo;
    private final Operacoes operacoes;
    private final List<Uso> usos;

    CadastroApoioServiceBase(CadastroApoioRepository<T> repositorio, AuditoriaService auditoria,
                             NamedParameterJdbcTemplate jdbc, Supplier<T> fabrica, String entidade, String rotulo,
                             Operacoes operacoes, List<Uso> usos) {
        this.repositorio = repositorio;
        this.auditoria = auditoria;
        this.jdbc = jdbc;
        this.fabrica = fabrica;
        this.entidade = entidade;
        this.rotulo = rotulo;
        this.operacoes = operacoes;
        this.usos = usos;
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
        return criar(nome, registro -> { });
    }

    /** Cria com o nome normalizado e único; {@code complemento} preenche o que for próprio do cadastro. */
    protected T criar(String nome, Consumer<T> complemento) {
        String n = normalizar(nome);
        if (repositorio.existsByNomeIgnoreCase(n)) {
            throw duplicado(n);
        }
        T registro = fabrica.get();
        registro.setNome(n);
        complemento.accept(registro);
        registro = repositorio.saveAndFlush(registro);
        auditoria.registrar(operacoes.criada(), entidade, registro.getId(), null, retrato(registro));
        return registro;
    }

    @Override
    @Transactional
    public T atualizar(UUID id, long versaoEsperada, String nome) {
        return atualizar(id, versaoEsperada, nome, registro -> { });
    }

    protected T atualizar(UUID id, long versaoEsperada, String nome, Consumer<T> complemento) {
        T registro = buscarPorId(id);
        if (registro.getVersao() != versaoEsperada) {
            throw new VersaoDesatualizadaException(rotulo, versaoEsperada, registro.getVersao());
        }
        String n = normalizar(nome);
        if (repositorio.existsByNomeIgnoreCaseAndIdNot(n, id)) {
            throw duplicado(n);
        }
        Map<String, Object> antes = retrato(registro);
        registro.setNome(n);
        complemento.accept(registro);
        registro = repositorio.saveAndFlush(registro);
        auditoria.registrar(operacoes.alterada(), entidade, id, antes, retrato(registro));
        return registro;
    }

    @Override
    @Transactional
    public T alterarAtivo(UUID id, boolean ativo) {
        T registro = buscarPorId(id);
        if (registro.isAtivo() != ativo) {
            registro.setAtivo(ativo);
            registro = repositorio.saveAndFlush(registro);
            auditoria.registrar(operacoes.alterada(), entidade, id, Map.of("ativo", !ativo), Map.of("ativo", ativo));
        }
        return registro;
    }

    /**
     * Exclui de vez só o que ninguém usa. Em uso (agentes, prestações, congregações), recusa com 409 e diz por quê:
     * nesse caso o caminho é inativar, que tira o registro das opções sem apagar o histórico.
     */
    @Override
    @Transactional
    public void excluir(UUID id) {
        T registro = buscarPorId(id);
        List<String> emUso = new ArrayList<>();
        MapSqlParameterSource parametros = new MapSqlParameterSource("id", id);
        for (Uso uso : usos) {
            Long quantidade = jdbc.queryForObject(uso.sqlContagem(), parametros, Long.class);
            if (quantidade != null && quantidade > 0) {
                emUso.add(quantidade + " " + (quantidade == 1 ? uso.singular() : uso.plural()));
            }
        }
        if (!emUso.isEmpty()) {
            throw new ConflitoEstadoException("A " + rotulo + " \"" + registro.getNome()
                    + "\" não pode ser excluída porque está em uso (" + String.join(", ", emUso)
                    + "). Inative-a para tirá-la das opções de cadastro.");
        }
        Map<String, Object> antes = retrato(registro);
        repositorio.delete(registro);
        repositorio.flush();
        auditoria.registrar(operacoes.excluida(), entidade, id, antes, null);
    }

    /** O que a auditoria guarda do registro (antes e depois de cada operação). */
    protected Map<String, Object> retrato(T registro) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("nome", registro.getNome());
        return m;
    }

    protected String rotulo() {
        return rotulo;
    }

    private DuplicidadeException duplicado(String nome) {
        return new DuplicidadeException("nome", "Já existe uma " + rotulo + " com o nome \"" + nome + "\".");
    }

    private String capitalizado() {
        return Character.toUpperCase(rotulo.charAt(0)) + rotulo.substring(1);
    }
}
