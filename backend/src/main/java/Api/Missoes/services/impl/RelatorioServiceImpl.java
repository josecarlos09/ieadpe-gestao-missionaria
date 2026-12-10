package Api.Missoes.services.impl;

import Api.Missoes.documents.RelatorioExcelDocument;
import Api.Missoes.documents.RelatorioPdfDocument;
import Api.Missoes.dtos.FiltroPrestacoes;
import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.TipoRelatorio;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.PrestacaoContasModel;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.ExtratoTalaoService;
import Api.Missoes.services.PrestacaoService;
import Api.Missoes.services.RelatorioService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class RelatorioServiceImpl implements RelatorioService {

    private static final long DIAS_MAXIMOS = 366;
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter ARQUIVO = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final NamedParameterJdbcTemplate jdbc;
    private final PrestacaoService prestacoes;
    private final AuditoriaService auditoria;
    private final UsuarioService usuarios;
    private final RelatorioPdfDocument pdf;
    private final RelatorioExcelDocument excel;

    public RelatorioServiceImpl(NamedParameterJdbcTemplate jdbc, PrestacaoService prestacoes,
                                AuditoriaService auditoria, UsuarioService usuarios, RelatorioPdfDocument pdf,
                                RelatorioExcelDocument excel) {
        this.jdbc = jdbc;
        this.prestacoes = prestacoes;
        this.auditoria = auditoria;
        this.usuarios = usuarios;
        this.pdf = pdf;
        this.excel = excel;
    }

    @Override
    @Transactional(readOnly = true)
    public RelatorioDto gerar(TipoRelatorio tipo, Filtros f) {
        validar(f);
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("desde", f.desde()).addValue("ate", f.ate())
                .addValue("area", f.areaId()).addValue("cong", f.congregacaoId()).addValue("agente", f.agenteId());
        String filtro = " WHERE NOT p.estornada AND p.data_prestacao BETWEEN :desde AND :ate"
                + (f.areaId() == null ? "" : " AND p.area_id = :area")
                + (f.congregacaoId() == null ? "" : " AND p.congregacao_id = :cong")
                + (f.agenteId() == null ? "" : " AND p.agente_id = :agente");
        List<Coluna> colunas;
        List<Map<String, Object>> linhas;
        RelatorioDto.Historico historico = null;
        switch (tipo) {
            case ARRECADACAO_PERIODO -> {
                colunas = List.of(RelatorioDto.data("data", "Data"), RelatorioDto.texto("talao", "Talão"),
                        RelatorioDto.texto("agente", "Agente"), RelatorioDto.texto("congregacao", "Congregação"),
                        RelatorioDto.texto("area", "Área"), RelatorioDto.moeda("valorFolha", "Valor da folha"),
                        RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor"));
                linhas = new ArrayList<>();
                for (PrestacaoContasModel pc : prestacoes.todas(new FiltroPrestacoes(f.agenteId(), null, f.areaId(),
                        f.congregacaoId(), f.desde(), f.ate(), false))) {
                    Map<String, Object> l = new LinkedHashMap<>();
                    l.put("data", pc.getDataPrestacao().toString());
                    l.put("talao", pc.getTalao().getNumero());
                    l.put("agente", pc.getAgente().getNome());
                    l.put("congregacao", pc.getCongregacao().getNome());
                    l.put("area", pc.getArea().getNome());
                    l.put("valorFolha", pc.getValorUnitario());
                    l.put("folhas", pc.getQuantidadeFolhas());
                    l.put("valor", pc.getValorTotal());
                    linhas.add(l);
                }
            }
            case POR_AGENTE -> {
                colunas = agrupadas("Agente", true);
                historico = historico("p.agente_id", "a.nome", "JOIN tb_agente a ON a.agente_id = p.agente_id",
                        filtro, p, f);
                linhas = consultar("SELECT a.nome, c.nome AS extra, count(*) AS prestacoes, "
                        + "count(DISTINCT p.talao_id) AS taloes, sum(p.quantidade_folhas) AS folhas, "
                        + "sum(p.valor_total) AS valor FROM tb_prestacao_contas p JOIN tb_agente a "
                        + "ON a.agente_id = p.agente_id JOIN tb_congregacao c ON c.congregacao_id = a.congregacao_id"
                        + filtro + " GROUP BY a.agente_id, a.nome, c.nome ORDER BY valor DESC, a.nome", p, true);
            }
            case POR_AREA -> {
                colunas = agrupadas("Área", false);
                linhas = consultar("SELECT r.nome, count(*) AS prestacoes, count(DISTINCT p.talao_id) AS taloes, "
                        + "sum(p.quantidade_folhas) AS folhas, sum(p.valor_total) AS valor FROM tb_prestacao_contas p "
                        + "JOIN tb_area r ON r.area_id = p.area_id" + filtro
                        + " GROUP BY r.area_id, r.nome ORDER BY valor DESC, r.nome", p, false);
            }
            case POR_CONGREGACAO -> {
                // Congregação não pertence a área (decisão de 09/12/2026): uma linha por congregação.
                colunas = agrupadas("Congregação", false);
                linhas = consultar("SELECT c.nome, count(*) AS prestacoes, "
                        + "count(DISTINCT p.talao_id) AS taloes, sum(p.quantidade_folhas) AS folhas, "
                        + "sum(p.valor_total) AS valor FROM tb_prestacao_contas p JOIN tb_congregacao c "
                        + "ON c.congregacao_id = p.congregacao_id" + filtro
                        + " GROUP BY c.congregacao_id, c.nome ORDER BY valor DESC, c.nome", p, false);
                historico = historico("p.congregacao_id", "c.nome",
                        "JOIN tb_congregacao c ON c.congregacao_id = p.congregacao_id", filtro, p, f);
            }
            case GERAL -> {
                colunas = List.of(RelatorioDto.texto("nome", "Valor da folha"),
                        RelatorioDto.inteiro("prestacoes", "Prestações"), RelatorioDto.inteiro("taloes", "Talões"),
                        RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor"));
                linhas = new ArrayList<>();
                for (Map<String, Object> l : consultar("SELECT p.valor_unitario AS face, count(*) AS prestacoes, "
                        + "count(DISTINCT p.talao_id) AS taloes, sum(p.quantidade_folhas) AS folhas, "
                        + "sum(p.valor_total) AS valor FROM tb_prestacao_contas p" + filtro
                        + " GROUP BY p.valor_unitario ORDER BY p.valor_unitario", p, false)) {
                    l.put("nome", "Talões de " + Api.Missoes.documents.ExtratoTalaoDocument.moeda(
                            (BigDecimal) l.remove("face")));
                    linhas.add(l);
                }
            }
            default -> throw new IllegalStateException();
        }
        Map<String, Object> totais = new LinkedHashMap<>();
        for (Coluna c : colunas) {
            if (("moeda".equals(c.tipo()) || "inteiro".equals(c.tipo())) && !"valorFolha".equals(c.chave())) {
                totais.put(c.chave(), somar(linhas, c));
            }
        }
        if (totais.containsKey("taloes")) {
            // Somar por linha contaria duas vezes o talão transferido (ou de agente que mudou de área).
            Long distintos = jdbc.queryForObject("SELECT count(DISTINCT p.talao_id) FROM tb_prestacao_contas p"
                    + filtro, p, Long.class);
            totais.put("taloes", distintos == null ? 0L : distintos);
        }
        return new RelatorioDto(tipo.identificador(), tipo.titulo(), descreverFiltros(f), colunas, linhas, totais,
                Relogio.agora(), historico);
    }

    private static final String[] MESES = {"jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov",
            "dez"};

    /** Valor por mês do período para cada grupo; linhas na ordem do maior total. */
    private RelatorioDto.Historico historico(String chave, String nome, String junta, String filtro,
                                             MapSqlParameterSource p, Filtros f) {
        List<java.time.YearMonth> meses = new ArrayList<>();
        for (var m = java.time.YearMonth.from(f.desde()); !m.isAfter(java.time.YearMonth.from(f.ate()));
             m = m.plusMonths(1)) {
            meses.add(m);
        }
        Map<String, BigDecimal[]> porGrupo = new LinkedHashMap<>();
        Map<String, String> nomes = new LinkedHashMap<>();
        jdbc.query("SELECT " + chave + "::text AS chave, " + nome + " AS nome, "
                + "to_char(p.data_prestacao, 'YYYY-MM') AS mes, sum(p.valor_total) AS valor "
                + "FROM tb_prestacao_contas p " + junta + filtro + " GROUP BY 1, 2, 3", p, rs -> {
            String k = rs.getString("chave");
            nomes.put(k, rs.getString("nome"));
            BigDecimal[] v = porGrupo.computeIfAbsent(k, x -> zeros(meses.size()));
            int i = meses.indexOf(java.time.YearMonth.parse(rs.getString("mes")));
            v[i] = v[i].add(rs.getBigDecimal("valor"));
        });
        List<RelatorioDto.LinhaHistorico> linhas = new ArrayList<>();
        BigDecimal[] totais = zeros(meses.size());
        for (var e : porGrupo.entrySet()) {
            BigDecimal total = BigDecimal.ZERO;
            for (int i = 0; i < meses.size(); i++) {
                total = total.add(e.getValue()[i]);
                totais[i] = totais[i].add(e.getValue()[i]);
            }
            linhas.add(new RelatorioDto.LinhaHistorico(nomes.get(e.getKey()), List.of(e.getValue()), total));
        }
        linhas.sort(java.util.Comparator.comparing(RelatorioDto.LinhaHistorico::total).reversed()
                .thenComparing(RelatorioDto.LinhaHistorico::rotulo));
        List<String> rotulos = meses.stream().map(m -> MESES[m.getMonthValue() - 1] + "/" + m.getYear()).toList();
        return new RelatorioDto.Historico(rotulos, linhas, List.of(totais));
    }

    private static BigDecimal[] zeros(int n) {
        BigDecimal[] v = new BigDecimal[n];
        java.util.Arrays.fill(v, BigDecimal.ZERO.setScale(2));
        return v;
    }

    @Override
    @Transactional
    public ExtratoTalaoService.Arquivo arquivo(TipoRelatorio tipo, Filtros f, String formato) {
        if (!"pdf".equals(formato) && !"xlsx".equals(formato)) {
            throw new RegraNegocioException("Formato inválido. Use pdf ou xlsx.");
        }
        RelatorioDto r = gerar(tipo, f);
        String emitidoPor = usuarios.buscarAutenticado().getLogin();
        String base = "relatorio-" + tipo.identificador() + "-" + ARQUIVO.format(f.desde()) + "-"
                + ARQUIVO.format(f.ate());
        ExtratoTalaoService.Arquivo arquivo = switch (formato) {
            case "pdf" -> new ExtratoTalaoService.Arquivo(base + ".pdf", pdf.gerar(r, emitidoPor));
            case "xlsx" -> new ExtratoTalaoService.Arquivo(base + ".xlsx", excel.gerar(r, emitidoPor));
            default -> throw new RegraNegocioException("Formato inválido. Use pdf ou xlsx.");
        };
        Map<String, Object> detalhe = new LinkedHashMap<>();
        detalhe.put("tipo", tipo.identificador());
        detalhe.put("formato", formato);
        detalhe.put("filtros", r.filtros());
        detalhe.put("linhas", r.linhas().size());
        detalhe.put("valor", r.totais().get("valor"));
        auditoria.registrar(OperacaoAuditoria.RELATORIO_GERADO, "RELATORIO", null, null, detalhe);
        return arquivo;
    }

    private static void validar(Filtros f) {
        if (f.desde() == null || f.ate() == null) {
            throw new RegraNegocioException("Informe o período do relatório.");
        }
        if (f.ate().isBefore(f.desde())) {
            throw new RegraNegocioException("A data final do período é anterior à inicial.");
        }
        if (ChronoUnit.DAYS.between(f.desde(), f.ate()) + 1 > DIAS_MAXIMOS) {
            throw new RegraNegocioException("O período do relatório pode ter no máximo 366 dias.");
        }
    }

    private static List<Coluna> agrupadas(String nome, boolean extra) {
        List<Coluna> c = new ArrayList<>();
        c.add(RelatorioDto.texto("nome", nome));
        if (extra) c.add(RelatorioDto.texto("extra", "Congregação atual"));
        c.add(RelatorioDto.inteiro("prestacoes", "Prestações"));
        c.add(RelatorioDto.inteiro("taloes", "Talões"));
        c.add(RelatorioDto.inteiro("folhas", "Folhas"));
        c.add(RelatorioDto.moeda("valor", "Valor"));
        return c;
    }

    private List<Map<String, Object>> consultar(String sql, MapSqlParameterSource p, boolean extra) {
        return jdbc.query(sql, p, (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            if (hasColumn(rs, "face")) l.put("face", rs.getBigDecimal("face").setScale(2, RoundingMode.HALF_UP));
            if (hasColumn(rs, "nome")) l.put("nome", rs.getString("nome"));
            if (extra) l.put("extra", rs.getString("extra"));
            l.put("prestacoes", rs.getLong("prestacoes"));
            l.put("taloes", rs.getLong("taloes"));
            l.put("folhas", rs.getLong("folhas"));
            l.put("valor", rs.getBigDecimal("valor").setScale(2, RoundingMode.HALF_UP));
            return l;
        });
    }

    private static boolean hasColumn(java.sql.ResultSet rs, String nome) throws java.sql.SQLException {
        var meta = rs.getMetaData();
        for (int i = 1; i <= meta.getColumnCount(); i++) {
            if (meta.getColumnLabel(i).equalsIgnoreCase(nome)) return true;
        }
        return false;
    }

    private static Object somar(List<Map<String, Object>> linhas, Coluna c) {
        if ("moeda".equals(c.tipo())) {
            BigDecimal s = BigDecimal.ZERO.setScale(2);
            for (Map<String, Object> l : linhas) s = s.add((BigDecimal) l.get(c.chave()));
            return s;
        }
        long s = 0;
        for (Map<String, Object> l : linhas) s += ((Number) l.get(c.chave())).longValue();
        return s;
    }

    private String descreverFiltros(Filtros f) {
        StringBuilder s = new StringBuilder("Período: ").append(DATA.format(f.desde())).append(" a ")
                .append(DATA.format(f.ate()));
        anexar(s, "Área", "SELECT nome FROM tb_area WHERE area_id = :id", f.areaId());
        anexar(s, "Congregação", "SELECT nome FROM tb_congregacao WHERE congregacao_id = :id", f.congregacaoId());
        anexar(s, "Agente", "SELECT nome FROM tb_agente WHERE agente_id = :id", f.agenteId());
        return s.toString();
    }

    private void anexar(StringBuilder s, String rotulo, String sql, UUID id) {
        if (id == null) return;
        List<String> nome = jdbc.queryForList(sql, new MapSqlParameterSource("id", id), String.class);
        s.append(" · ").append(rotulo).append(": ").append(nome.isEmpty() ? "—" : nome.getFirst());
    }
}
