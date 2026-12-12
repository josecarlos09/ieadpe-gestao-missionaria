package Api.Missoes.services.impl;

import Api.Missoes.documents.RelatorioExcelDocument;
import Api.Missoes.documents.RelatorioPdfDocument;
import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import Api.Missoes.dtos.RelatorioDto.FiltroAplicado;
import Api.Missoes.dtos.RelatorioDto.Historico;
import Api.Missoes.dtos.RelatorioDto.LinhaHistorico;
import Api.Missoes.dtos.RelatorioDto.Resumo;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.TipoRelatorio;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.exceptions.RelatorioLimiteException;
import Api.Missoes.repositorys.RelatorioConsultaRepository;
import Api.Missoes.repositorys.RelatorioConsultaRepository.Indicadores;
import Api.Missoes.repositorys.RelatorioConsultaRepository.Recorte;
import Api.Missoes.repositorys.RelatorioConsultaRepository.ValorMensal;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.ExtratoTalaoService;
import Api.Missoes.services.RelatorioService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.FormatoBrasileiro;
import Api.Missoes.utils.Relogio;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;

/**
 * Monta os seis relatórios a partir das consultas de {@link RelatorioConsultaRepository} e entrega o mesmo
 * {@link RelatorioDto} para a tela, o PDF e o Excel.
 *
 * <p>Regras dos totais: prestações, folhas e valor são somados linha a linha; talões, agentes e congregações vêm
 * dos indicadores do recorte (contados sem repetição no banco), porque o mesmo talão pode aparecer em duas linhas
 * (talão transferido, agente que mudou de área).</p>
 */
@Service
public class RelatorioServiceImpl implements RelatorioService {

    private static final DateTimeFormatter ARQUIVO = DateTimeFormatter.ofPattern("yyyyMMdd");
    private static final String[] MESES = {"jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out",
            "nov", "dez"};
    /** Colunas cujo total é contado sem repetição, e não somado por linha. */
    private static final Set<String> DISTINTOS = Set.of("taloes", "agentes", "congregacoes");

    private final RelatorioConsultaRepository consultas;
    private final AuditoriaService auditoria;
    private final UsuarioService usuarios;
    private final RelatorioPdfDocument pdf;
    private final RelatorioExcelDocument excel;
    private final int periodoMaximoDias;
    private final int maxLinhas;

    public RelatorioServiceImpl(RelatorioConsultaRepository consultas, AuditoriaService auditoria,
                                UsuarioService usuarios, RelatorioPdfDocument pdf, RelatorioExcelDocument excel,
                                @Value("${aplicacao.relatorios.periodo-maximo-dias:366}") int periodoMaximoDias,
                                @Value("${aplicacao.relatorios.max-linhas:10000}") int maxLinhas) {
        this.consultas = consultas;
        this.auditoria = auditoria;
        this.usuarios = usuarios;
        this.pdf = pdf;
        this.excel = excel;
        this.periodoMaximoDias = periodoMaximoDias;
        this.maxLinhas = maxLinhas;
    }

    /** O que cada tipo de relatório contribui: colunas, linhas e, se houver, o histórico mensal. */
    private record Conteudo(List<Coluna> colunas, List<Map<String, Object>> linhas, Historico historico) {

        Conteudo(List<Coluna> colunas, List<Map<String, Object>> linhas) {
            this(colunas, linhas, null);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public RelatorioDto gerar(TipoRelatorio tipo, Filtros f) {
        validar(f);
        Recorte r = new Recorte(f.desde(), f.ate(), f.areaId(), f.congregacaoId(), f.agenteId(), f.talao());
        List<FiltroAplicado> aplicados = filtrosAplicados(f);
        Indicadores ind = consultas.indicadores(r);
        Conteudo c = switch (tipo) {
            case ARRECADACAO_PERIODO -> arrecadacaoNoPeriodo(r, ind);
            case POR_AGENTE -> porAgente(r);
            case POR_AREA -> porArea(r);
            case POR_CONGREGACAO -> porCongregacao(r);
            case POR_TALAO -> porTalao(r);
            case GERAL -> geral(r);
        };
        String periodo = FormatoBrasileiro.data(f.desde()) + " a " + FormatoBrasileiro.data(f.ate());
        return new RelatorioDto(tipo.identificador(), tipo.titulo(), resumoDosFiltros(periodo, aplicados), periodo,
                aplicados, new Resumo(ind.valor(), ind.prestacoes(), ind.taloes(), ind.folhas(), ind.agentes(),
                ind.congregacoes(), ind.areas()), c.colunas(), c.linhas(), totais(c.colunas(), c.linhas(), ind),
                Relogio.agora(), c.historico());
    }

    // ----- Os seis relatórios -----

    private Conteudo arrecadacaoNoPeriodo(Recorte r, Indicadores ind) {
        if (ind.prestacoes() > maxLinhas) {
            throw new RelatorioLimiteException("O relatório teria " + FormatoBrasileiro.inteiro(ind.prestacoes())
                    + " prestações; o limite é " + FormatoBrasileiro.inteiro(maxLinhas)
                    + ". Escolha um período menor ou filtre por área, congregação ou agente.",
                    Map.of("periodo", "Linhas demais para um relatório."));
        }
        return new Conteudo(List.of(RelatorioDto.data("data", "Data"), RelatorioDto.texto("talao", "Talão"),
                RelatorioDto.texto("agente", "Agente"), RelatorioDto.texto("congregacao", "Congregação"),
                RelatorioDto.texto("area", "Área"), RelatorioDto.moeda("valorFolha", "Valor da folha"),
                RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor")),
                consultas.prestacoes(r));
    }

    private Conteudo porAgente(Recorte r) {
        List<Coluna> colunas = List.of(RelatorioDto.texto("nome", "Agente"),
                RelatorioDto.texto("extra", "Congregação atual"), RelatorioDto.inteiro("prestacoes", "Prestações"),
                RelatorioDto.inteiro("taloes", "Talões"), RelatorioDto.inteiro("folhas", "Folhas"),
                RelatorioDto.moeda("valor", "Valor"));
        return new Conteudo(colunas, consultas.porAgente(r), historico(consultas.mensalPorAgente(r), r));
    }

    private Conteudo porArea(Recorte r) {
        List<Coluna> colunas = List.of(RelatorioDto.texto("nome", "Área"),
                RelatorioDto.inteiro("congregacoes", "Congregações"), RelatorioDto.inteiro("agentes", "Agentes"),
                RelatorioDto.inteiro("prestacoes", "Prestações"), RelatorioDto.inteiro("taloes", "Talões"),
                RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor"));
        return new Conteudo(colunas, consultas.porArea(r));
    }

    /** Uma linha por congregação, com a área ao lado (sem subtotais: o total por área é o relatório por área). */
    private Conteudo porCongregacao(Recorte r) {
        List<Coluna> colunas = List.of(RelatorioDto.texto("nome", "Congregação"), RelatorioDto.texto("area", "Área"),
                RelatorioDto.inteiro("agentes", "Agentes"), RelatorioDto.inteiro("prestacoes", "Prestações"),
                RelatorioDto.inteiro("taloes", "Talões"), RelatorioDto.inteiro("folhas", "Folhas"),
                RelatorioDto.moeda("valor", "Valor"));
        return new Conteudo(colunas, consultas.porCongregacao(r), historico(consultas.mensalPorCongregacao(r), r));
    }

    /** Uma linha por talão: quem prestou contas dele, quantas folhas e quanto, e a última prestação. */
    private Conteudo porTalao(Recorte r) {
        List<Coluna> colunas = List.of(RelatorioDto.texto("talao", "Talão"), RelatorioDto.texto("agente", "Agente"),
                RelatorioDto.texto("congregacao", "Congregação"), RelatorioDto.moeda("valorFolha", "Valor da folha"),
                RelatorioDto.data("ultima", "Última prestação"), RelatorioDto.inteiro("prestacoes", "Prestações"),
                RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor"));
        return new Conteudo(colunas, consultas.porTalao(r));
    }

    /** Visão geral do campo: o que entrou em cada valor de folha. */
    private Conteudo geral(Recorte r) {
        List<Coluna> colunas = List.of(RelatorioDto.texto("nome", "Valor da folha"),
                RelatorioDto.inteiro("agentes", "Agentes"), RelatorioDto.inteiro("prestacoes", "Prestações"),
                RelatorioDto.inteiro("taloes", "Talões"), RelatorioDto.inteiro("folhas", "Folhas"),
                RelatorioDto.moeda("valor", "Valor"));
        List<Map<String, Object>> linhas = new ArrayList<>();
        for (Map<String, Object> l : consultas.porValorFolha(r)) {
            Map<String, Object> linha = new LinkedHashMap<>();
            linha.put("nome", "Talões de " + FormatoBrasileiro.moeda((BigDecimal) l.remove("face")));
            linha.putAll(l);
            linhas.add(linha);
        }
        return new Conteudo(colunas, linhas);
    }

    // ----- Totais, filtros e histórico -----

    private static Map<String, Object> totais(List<Coluna> colunas, List<Map<String, Object>> linhas,
                                              Indicadores ind) {
        Map<String, Function<Indicadores, Long>> distintos = Map.of("taloes", Indicadores::taloes,
                "agentes", Indicadores::agentes, "congregacoes", Indicadores::congregacoes);
        Map<String, Object> totais = new LinkedHashMap<>();
        for (Coluna c : colunas) {
            if (!c.numerica() || "valorFolha".equals(c.chave())) continue;
            if (DISTINTOS.contains(c.chave())) {
                totais.put(c.chave(), distintos.get(c.chave()).apply(ind));
            } else if ("moeda".equals(c.tipo())) {
                BigDecimal s = BigDecimal.ZERO.setScale(2);
                for (Map<String, Object> l : linhas) s = s.add((BigDecimal) l.get(c.chave()));
                totais.put(c.chave(), s);
            } else {
                long s = 0;
                for (Map<String, Object> l : linhas) s += ((Number) l.get(c.chave())).longValue();
                totais.put(c.chave(), s);
            }
        }
        return totais;
    }

    /** Valor por mês de cada grupo; linhas na ordem do maior total. */
    private static Historico historico(List<ValorMensal> valores, Recorte r) {
        List<YearMonth> meses = new ArrayList<>();
        for (YearMonth m = YearMonth.from(r.desde()); !m.isAfter(YearMonth.from(r.ate())); m = m.plusMonths(1)) {
            meses.add(m);
        }
        Map<String, BigDecimal[]> porGrupo = new LinkedHashMap<>();
        Map<String, String> nomes = new LinkedHashMap<>();
        for (ValorMensal v : valores) {
            nomes.put(v.chave(), v.nome());
            BigDecimal[] linha = porGrupo.computeIfAbsent(v.chave(), x -> zeros(meses.size()));
            int i = meses.indexOf(v.mes());
            linha[i] = linha[i].add(v.valor());
        }
        BigDecimal[] totais = zeros(meses.size());
        List<LinhaHistorico> linhas = new ArrayList<>();
        for (var e : porGrupo.entrySet()) {
            BigDecimal total = BigDecimal.ZERO.setScale(2);
            for (int i = 0; i < meses.size(); i++) {
                total = total.add(e.getValue()[i]);
                totais[i] = totais[i].add(e.getValue()[i]);
            }
            linhas.add(new LinhaHistorico(nomes.get(e.getKey()), List.of(e.getValue()), total));
        }
        linhas.sort(Comparator.comparing(LinhaHistorico::total).reversed().thenComparing(LinhaHistorico::rotulo));
        List<String> rotulos = meses.stream().map(m -> MESES[m.getMonthValue() - 1] + "/" + m.getYear()).toList();
        return new Historico(rotulos, linhas, List.of(totais));
    }

    private static BigDecimal[] zeros(int n) {
        BigDecimal[] v = new BigDecimal[n];
        Arrays.fill(v, BigDecimal.ZERO.setScale(2));
        return v;
    }

    /** Nome de cada recorte escolhido; um id que não existe é 404 (e não um relatório vazio enganoso). */
    private List<FiltroAplicado> filtrosAplicados(Filtros f) {
        List<FiltroAplicado> lista = new ArrayList<>();
        anexar(lista, "Área", f.areaId(), consultas::nomeDaArea, "Área não encontrada.");
        anexar(lista, "Congregação", f.congregacaoId(), consultas::nomeDaCongregacao, "Congregação não encontrada.");
        anexar(lista, "Agente", f.agenteId(), consultas::nomeDoAgente, "Agente não encontrado.");
        if (f.talao() != null) {
            if (!consultas.talaoExiste(f.talao())) throw new NotFoundException("Talão nº " + f.talao()
                    + " não encontrado.");
            lista.add(new FiltroAplicado("Talão", "nº " + f.talao()));
        }
        return List.copyOf(lista);
    }

    private static void anexar(List<FiltroAplicado> lista, String rotulo, UUID id,
                               Function<UUID, Optional<String>> nome, String naoEncontrado) {
        if (id == null) return;
        lista.add(new FiltroAplicado(rotulo, nome.apply(id).orElseThrow(() -> new NotFoundException(naoEncontrado))));
    }

    private static String resumoDosFiltros(String periodo, List<FiltroAplicado> aplicados) {
        StringBuilder s = new StringBuilder("Período: ").append(periodo);
        for (FiltroAplicado a : aplicados) s.append(" · ").append(a.rotulo()).append(": ").append(a.valor());
        return s.toString();
    }

    private void validar(Filtros f) {
        if (f.desde() == null || f.ate() == null) {
            throw new RegraNegocioException("Informe o período do relatório.");
        }
        if (f.ate().isBefore(f.desde())) {
            throw new RegraNegocioException("A data final do período é anterior à inicial.");
        }
        if (ChronoUnit.DAYS.between(f.desde(), f.ate()) + 1 > periodoMaximoDias) {
            throw new RegraNegocioException("O período do relatório pode ter no máximo " + periodoMaximoDias
                    + " dias.");
        }
    }

    // ----- Arquivos -----

    @Override
    @Transactional
    public ExtratoTalaoService.Arquivo arquivo(TipoRelatorio tipo, Filtros f, String formato) {
        if (!"pdf".equals(formato) && !"xlsx".equals(formato)) {
            throw new RegraNegocioException("Formato inválido. Use pdf ou xlsx.");
        }
        RelatorioDto r = gerar(tipo, f);
        String emitidoPor = usuarios.buscarAutenticado().getNome();
        String base = "relatorio-" + tipo.identificador() + "-" + ARQUIVO.format(f.desde()) + "-"
                + ARQUIVO.format(f.ate());
        ExtratoTalaoService.Arquivo arquivo = "pdf".equals(formato)
                ? new ExtratoTalaoService.Arquivo(base + ".pdf", pdf.gerar(r, emitidoPor))
                : new ExtratoTalaoService.Arquivo(base + ".xlsx", excel.gerar(r, emitidoPor));
        Map<String, Object> detalhe = new LinkedHashMap<>();
        detalhe.put("tipo", tipo.identificador());
        detalhe.put("formato", formato);
        detalhe.put("filtros", r.filtros());
        detalhe.put("linhas", r.linhas().size());
        detalhe.put("valor", r.totais().get("valor"));
        auditoria.registrar(OperacaoAuditoria.RELATORIO_GERADO, "RELATORIO", null, null, detalhe);
        return arquivo;
    }
}
