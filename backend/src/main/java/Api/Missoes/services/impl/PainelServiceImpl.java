package Api.Missoes.services.impl;

import Api.Missoes.dtos.FiltroPrestacoes;
import Api.Missoes.dtos.PainelResponseDto;
import Api.Missoes.dtos.PainelResponseDto.Grupo;
import Api.Missoes.dtos.PainelResponseDto.Indicadores;
import Api.Missoes.dtos.PainelResponseDto.Mes;
import Api.Missoes.dtos.PainelResponseDto.Situacao;
import Api.Missoes.dtos.PainelResponseDto.VendaPorValor;
import Api.Missoes.dtos.PrestacaoResponseDto;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.services.PainelService;
import Api.Missoes.services.PrestacaoService;
import Api.Missoes.utils.Relogio;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Indicadores conforme a seção 2 da spec: "entregues" são talões distintos com prestação no período; "distribuídos"
 * são entregas (associações) iniciadas no período.
 */
@Service
public class PainelServiceImpl implements PainelService {

    private static final int TOPO = 10;
    /** Valores de face existentes (ck_talao_valor_face). */
    private static final int[] VALORES_FACE = {2, 10, 20, 50, 100};

    private final NamedParameterJdbcTemplate jdbc;
    private final PrestacaoService prestacoes;

    public PainelServiceImpl(NamedParameterJdbcTemplate jdbc, PrestacaoService prestacoes) {
        this.jdbc = jdbc;
        this.prestacoes = prestacoes;
    }

    @Override
    @Transactional(readOnly = true)
    public PainelResponseDto carregar(LocalDate desde, LocalDate ate, UUID areaId, UUID congregacaoId) {
        LocalDate hoje = Relogio.agora().toLocalDate();
        LocalDate fim = ate == null ? hoje : ate;
        LocalDate inicio = desde == null ? fim.withDayOfMonth(1) : desde;
        if (fim.isBefore(inicio)) {
            throw new RegraNegocioException("A data final do período é anterior à inicial.");
        }
        MapSqlParameterSource p = new MapSqlParameterSource().addValue("desde", inicio).addValue("ate", fim)
                .addValue("area", areaId).addValue("cong", congregacaoId)
                .addValue("hoje", hoje).addValue("inicioMes", hoje.withDayOfMonth(1));
        String filtro = filtroPrestacao(areaId, congregacaoId);
        String filtroAgente = filtroAgente(areaId, congregacaoId);
        String periodo = " AND p.data_prestacao BETWEEN :desde AND :ate";

        Map<String, Object> soma = jdbc.queryForMap("SELECT count(*) AS q, coalesce(sum(p.quantidade_folhas),0) AS f, "
                + "coalesce(sum(p.valor_total),0) AS v, count(DISTINCT p.talao_id) AS entregues, "
                + "count(DISTINCT p.talao_id) FILTER (WHERE p.finaliza_talao) AS finalizados "
                + "FROM tb_prestacao_contas p WHERE TRUE" + filtro + periodo, p);
        BigDecimal hojeValor = valor("SELECT coalesce(sum(p.valor_total),0) FROM tb_prestacao_contas p "
                + "WHERE p.data_prestacao = :hoje" + filtro, p);
        BigDecimal mesValor = valor("SELECT coalesce(sum(p.valor_total),0) FROM tb_prestacao_contas p "
                + "WHERE p.data_prestacao BETWEEN :inicioMes AND :hoje" + filtro, p);
        long distribuidos = numero("SELECT count(*) FROM tb_associacao_talao s JOIN tb_agente a ON a.agente_id = "
                + "s.agente_id WHERE s.inicio::date BETWEEN :desde AND :ate" + filtroAgente, p);
        long comAgente = numero("SELECT count(*) FROM tb_talao t JOIN tb_agente a ON a.agente_id = t.agente_atual_id "
                + "WHERE t.situacao = 'COM_AGENTE'" + filtroAgente, p);
        long disponiveis = numero("SELECT count(*) FROM tb_talao WHERE situacao = 'DISPONIVEL'", p);
        long ativos = numero("SELECT count(*) FROM tb_agente a WHERE a.situacao = 'ATIVO'" + filtroAgente, p);
        long inativos = numero("SELECT count(*) FROM tb_agente a WHERE a.situacao = 'INATIVO'" + filtroAgente, p);

        Indicadores indicadores = new Indicadores(((Number) soma.get("f")).longValue(), dinheiro(soma.get("v")),
                ((Number) soma.get("q")).longValue(), ((Number) soma.get("entregues")).longValue(),
                ((Number) soma.get("finalizados")).longValue(), distribuidos, comAgente, disponiveis, ativos,
                inativos, hojeValor, mesValor);

        List<Mes> evolucao = evolucao(fim, filtro, p);
        List<Grupo> porArea = grupos("SELECT r.area_id AS id, r.nome, sum(p.valor_total) AS v, "
                + "sum(p.quantidade_folhas) AS f FROM tb_prestacao_contas p JOIN tb_area r ON r.area_id = p.area_id "
                + "WHERE TRUE" + filtro + periodo + " GROUP BY r.area_id, r.nome ORDER BY v DESC", p);
        List<Grupo> porCongregacao = grupos("SELECT c.congregacao_id AS id, c.nome, sum(p.valor_total) AS v, "
                + "sum(p.quantidade_folhas) AS f FROM tb_prestacao_contas p JOIN tb_congregacao c "
                + "ON c.congregacao_id = p.congregacao_id WHERE TRUE" + filtro + periodo
                + " GROUP BY c.congregacao_id, c.nome ORDER BY v DESC LIMIT " + TOPO, p);
        List<Grupo> agentes = grupos("SELECT a.agente_id AS id, a.nome, sum(p.valor_total) AS v, "
                + "sum(p.quantidade_folhas) AS f FROM tb_prestacao_contas p JOIN tb_agente a "
                + "ON a.agente_id = p.agente_id WHERE TRUE" + filtro + periodo
                + " GROUP BY a.agente_id, a.nome ORDER BY v DESC LIMIT " + TOPO, p);
        List<Situacao> situacoes = jdbc.query("SELECT situacao, count(*) AS q FROM tb_talao GROUP BY situacao "
                + "ORDER BY situacao", p, (rs, i) -> new Situacao(rs.getString("situacao"), rs.getLong("q")));

        List<PrestacaoResponseDto> ultimas = prestacoes.listar(
                        new FiltroPrestacoes(null, null, areaId, congregacaoId, null, null),
                        PageRequest.of(0, 8, Sort.by(Sort.Direction.DESC, "registradoEm")))
                .map(PrestacaoResponseDto::de).getContent();

        return new PainelResponseDto(inicio, fim, indicadores, evolucao, porArea, porCongregacao, agentes,
                situacoes, ultimas, vendasPorValor(filtro + periodo, p));
    }

    private List<Mes> evolucao(LocalDate fim, String filtro, MapSqlParameterSource p) {
        YearMonth ultimo = YearMonth.from(fim);
        YearMonth primeiro = ultimo.minusMonths(11);
        MapSqlParameterSource q = new MapSqlParameterSource(p.getValues())
                .addValue("ini", primeiro.atDay(1)).addValue("fimSerie", ultimo.atEndOfMonth());
        Map<String, Object[]> porMes = new HashMap<>();
        jdbc.query("SELECT to_char(p.data_prestacao, 'YYYY-MM') AS mes, sum(p.valor_total) AS v, "
                + "sum(p.quantidade_folhas) AS f FROM tb_prestacao_contas p WHERE TRUE"
                + filtro + " AND p.data_prestacao BETWEEN :ini AND :fimSerie GROUP BY 1", q, rs -> {
                    porMes.put(rs.getString("mes"), new Object[]{rs.getBigDecimal("v"), rs.getLong("f")});
                });
        List<Mes> meses = new ArrayList<>();
        for (YearMonth m = primeiro; !m.isAfter(ultimo); m = m.plusMonths(1)) {
            Object[] v = porMes.get(m.toString());
            meses.add(v == null ? new Mes(m.toString(), dinheiro(0), 0)
                    : new Mes(m.toString(), dinheiro(v[0]), (Long) v[1]));
        }
        return meses;
    }

    /** Folhas vendidas por valor de face no mesmo período e filtros dos demais indicadores (uma consulta só). */
    private List<VendaPorValor> vendasPorValor(String filtro, MapSqlParameterSource p) {
        Map<Integer, Object[]> porValor = new HashMap<>();
        jdbc.query("SELECT p.valor_unitario::int AS face, sum(p.quantidade_folhas) AS f, sum(p.valor_total) AS v "
                + "FROM tb_prestacao_contas p WHERE TRUE" + filtro + " GROUP BY 1", p, rs -> {
                    porValor.put(rs.getInt("face"), new Object[]{rs.getLong("f"), rs.getBigDecimal("v")});
                });
        List<VendaPorValor> vendas = new ArrayList<>();
        for (int face : VALORES_FACE) {
            Object[] v = porValor.get(face);
            vendas.add(new VendaPorValor(dinheiro(face), v == null ? 0 : (Long) v[0], dinheiro(v == null ? 0 : v[1])));
        }
        return vendas;
    }

    private static String filtroPrestacao(UUID area, UUID cong) {
        return (area == null ? "" : " AND p.area_id = :area") + (cong == null ? "" : " AND p.congregacao_id = :cong");
    }

    private static String filtroAgente(UUID area, UUID cong) {
        return (area == null ? "" : " AND a.area_id = :area") + (cong == null ? "" : " AND a.congregacao_id = :cong");
    }

    private List<Grupo> grupos(String sql, MapSqlParameterSource p) {
        return jdbc.query(sql, p, (rs, i) -> new Grupo(rs.getObject("id", UUID.class), rs.getString("nome"),
                dinheiro(rs.getBigDecimal("v")), rs.getLong("f")));
    }

    private BigDecimal valor(String sql, MapSqlParameterSource p) {
        return dinheiro(jdbc.queryForObject(sql, p, BigDecimal.class));
    }

    private long numero(String sql, MapSqlParameterSource p) {
        Long n = jdbc.queryForObject(sql, p, Long.class);
        return n == null ? 0 : n;
    }

    private static BigDecimal dinheiro(Object valor) {
        BigDecimal v = valor instanceof BigDecimal b ? b : valor instanceof Number n ? BigDecimal.valueOf(n.doubleValue())
                : BigDecimal.ZERO;
        return v.setScale(2, java.math.RoundingMode.HALF_UP);
    }
}
