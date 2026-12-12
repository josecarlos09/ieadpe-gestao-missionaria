package Api.Missoes.repositorys;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Consultas dos relatórios, direto em SQL sobre {@code tb_prestacao_contas}: somas e contagens no banco, sem
 * trazer prestações para a memória (exceto a listagem da arrecadação no período, limitada pelo serviço).
 *
 * <p>Todas as consultas usam o mesmo {@link Recorte}, então tela, PDF, Excel e indicadores olham
 * exatamente o mesmo conjunto de prestações. Área, congregação e agente são os gravados na prestação (o retrato do
 * dia em que foi registrada), e não os cadastros de hoje: mudar um agente de congregação não reescreve o passado.</p>
 */
@Repository
public class RelatorioConsultaRepository {

    /** Período (inclusivo nas duas pontas) e recortes opcionais. */
    public record Recorte(LocalDate desde, LocalDate ate, UUID areaId, UUID congregacaoId, UUID agenteId,
                          String talao) {

        public Recorte(LocalDate desde, LocalDate ate, UUID areaId, UUID congregacaoId, UUID agenteId) {
            this(desde, ate, areaId, congregacaoId, agenteId, null);
        }

        String where() {
            return " WHERE p.data_prestacao BETWEEN :desde AND :ate"
                    + (areaId == null ? "" : " AND p.area_id = :area")
                    + (congregacaoId == null ? "" : " AND p.congregacao_id = :cong")
                    + (agenteId == null ? "" : " AND p.agente_id = :agente")
                    + (talao == null ? "" : " AND p.talao_id IN (SELECT tt.talao_id FROM tb_talao tt"
                    + " WHERE tt.numero = :talao)");
        }

        MapSqlParameterSource parametros() {
            return new MapSqlParameterSource().addValue("desde", desde).addValue("ate", ate)
                    .addValue("area", areaId).addValue("cong", congregacaoId).addValue("agente", agenteId)
                    .addValue("talao", talao);
        }
    }

    /** Indicadores do recorte; talões, agentes, congregações e áreas sem repetição. */
    public record Indicadores(BigDecimal valor, long prestacoes, long taloes, long folhas, long agentes,
                              long congregacoes, long areas) {
    }

    /** Valor de um grupo (agente, congregação) em um mês. */
    public record ValorMensal(String chave, String nome, YearMonth mes, BigDecimal valor) {
    }

    private static final String CONTAGENS = "count(*) AS prestacoes, count(DISTINCT p.talao_id) AS taloes, "
            + "sum(p.quantidade_folhas) AS folhas, sum(p.valor_total) AS valor";

    private final NamedParameterJdbcTemplate jdbc;

    public RelatorioConsultaRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Indicadores indicadores(Recorte r) {
        return jdbc.queryForObject("SELECT coalesce(sum(p.valor_total), 0) AS valor, count(*) AS prestacoes, "
                + "count(DISTINCT p.talao_id) AS taloes, coalesce(sum(p.quantidade_folhas), 0) AS folhas, "
                + "count(DISTINCT p.agente_id) AS agentes, count(DISTINCT p.congregacao_id) AS congregacoes, "
                + "count(DISTINCT p.area_id) AS areas FROM tb_prestacao_contas p" + r.where(), r.parametros(),
                (rs, i) -> new Indicadores(moeda(rs, "valor"), rs.getLong("prestacoes"), rs.getLong("taloes"),
                        rs.getLong("folhas"), rs.getLong("agentes"), rs.getLong("congregacoes"), rs.getLong("areas")));
    }

    /** Cada prestação do recorte, na ordem em que aconteceram. */
    public List<Map<String, Object>> prestacoes(Recorte r) {
        return jdbc.query("SELECT p.data_prestacao, t.numero, a.nome AS agente, c.nome AS congregacao, "
                + "ar.nome AS area, p.valor_unitario, p.quantidade_folhas, p.valor_total "
                + "FROM tb_prestacao_contas p JOIN tb_talao t ON t.talao_id = p.talao_id "
                + "JOIN tb_agente a ON a.agente_id = p.agente_id "
                + "JOIN tb_congregacao c ON c.congregacao_id = p.congregacao_id "
                + "JOIN tb_area ar ON ar.area_id = p.area_id" + r.where()
                + " ORDER BY p.data_prestacao, p.registrado_em, t.numero", r.parametros(), (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("data", rs.getObject("data_prestacao", LocalDate.class).toString());
            l.put("talao", rs.getString("numero"));
            l.put("agente", rs.getString("agente"));
            l.put("congregacao", rs.getString("congregacao"));
            l.put("area", rs.getString("area"));
            l.put("valorFolha", moeda(rs, "valor_unitario"));
            l.put("folhas", rs.getLong("quantidade_folhas"));
            l.put("valor", moeda(rs, "valor_total"));
            return l;
        });
    }

    /** Uma linha por agente; "extra" é a congregação atual do agente (para identificá-lo). */
    public List<Map<String, Object>> porAgente(Recorte r) {
        return jdbc.query("SELECT a.nome, c.nome AS extra, " + CONTAGENS + " FROM tb_prestacao_contas p "
                + "JOIN tb_agente a ON a.agente_id = p.agente_id "
                + "JOIN tb_congregacao c ON c.congregacao_id = a.congregacao_id" + r.where()
                + " GROUP BY a.agente_id, a.nome, c.nome ORDER BY valor DESC, a.nome", r.parametros(), (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("nome", rs.getString("nome"));
            l.put("extra", rs.getString("extra"));
            contagens(rs, l);
            return l;
        });
    }

    /** Uma linha por área, com quantas congregações e agentes contribuíram nela. */
    public List<Map<String, Object>> porArea(Recorte r) {
        return jdbc.query("SELECT ar.nome, count(DISTINCT p.congregacao_id) AS congregacoes, "
                + "count(DISTINCT p.agente_id) AS agentes, " + CONTAGENS + " FROM tb_prestacao_contas p "
                + "JOIN tb_area ar ON ar.area_id = p.area_id" + r.where()
                + " GROUP BY ar.area_id, ar.nome ORDER BY valor DESC, ar.nome", r.parametros(), (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("nome", rs.getString("nome"));
            l.put("congregacoes", rs.getLong("congregacoes"));
            l.put("agentes", rs.getLong("agentes"));
            contagens(rs, l);
            return l;
        });
    }

    /** Uma linha por congregação, com a área dela; áreas em ordem alfabética e, dentro da área, do maior valor. */
    public List<Map<String, Object>> porCongregacao(Recorte r) {
        return jdbc.query("SELECT ar.nome AS area, c.nome, "
                + "count(DISTINCT p.agente_id) AS agentes, " + CONTAGENS + " FROM tb_prestacao_contas p "
                + "JOIN tb_area ar ON ar.area_id = p.area_id "
                + "JOIN tb_congregacao c ON c.congregacao_id = p.congregacao_id" + r.where()
                + " GROUP BY ar.area_id, ar.nome, c.congregacao_id, c.nome ORDER BY ar.nome, ar.area_id, valor DESC, "
                + "c.nome", r.parametros(), (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("area", rs.getString("area"));
            l.put("nome", rs.getString("nome"));
            l.put("agentes", rs.getLong("agentes"));
            contagens(rs, l);
            return l;
        });
    }

    /**
     * Uma linha por talão (e por agente, se o talão passou de um agente para outro no período), na ordem do número.
     * A congregação é a gravada nas prestações; se mudou no período, a mais recente.
     */
    public List<Map<String, Object>> porTalao(Recorte r) {
        return jdbc.query("SELECT t.numero, a.nome AS agente, "
                + "(array_agg(c.nome ORDER BY p.data_prestacao DESC, p.registrado_em DESC))[1] AS congregacao, "
                + "max(p.valor_unitario) AS valor_folha, max(p.data_prestacao) AS ultima, " + CONTAGENS + " FROM tb_prestacao_contas p "
                + "JOIN tb_talao t ON t.talao_id = p.talao_id JOIN tb_agente a ON a.agente_id = p.agente_id "
                + "JOIN tb_congregacao c ON c.congregacao_id = p.congregacao_id" + r.where()
                + " GROUP BY t.talao_id, t.numero, a.agente_id, a.nome"
                + " ORDER BY length(t.numero), t.numero, a.nome", r.parametros(), (rs, i) -> {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("talao", rs.getString("numero"));
            l.put("agente", rs.getString("agente"));
            l.put("congregacao", rs.getString("congregacao"));
            l.put("valorFolha", moeda(rs, "valor_folha"));
            l.put("ultima", rs.getObject("ultima", LocalDate.class).toString());
            l.put("prestacoes", rs.getLong("prestacoes"));
            l.put("folhas", rs.getLong("folhas"));
            l.put("valor", moeda(rs, "valor"));
            return l;
        });
    }

    /** O talão existe? (para avisar "não encontrado" em vez de um relatório vazio). */
    public boolean talaoExiste(String numero) {
        Boolean existe = jdbc.queryForObject("SELECT EXISTS (SELECT 1 FROM tb_talao WHERE numero = :n)",
                new MapSqlParameterSource("n", numero), Boolean.class);
        return Boolean.TRUE.equals(existe);
    }

    /** Uma linha por valor de folha (R$ 2, 10, 20, 50, 100). */
    public List<Map<String, Object>> porValorFolha(Recorte r) {
        return jdbc.query("SELECT p.valor_unitario AS face, count(DISTINCT p.agente_id) AS agentes, " + CONTAGENS
                + " FROM tb_prestacao_contas p" + r.where() + " GROUP BY p.valor_unitario ORDER BY p.valor_unitario",
                r.parametros(), (rs, i) -> {
                    Map<String, Object> l = new LinkedHashMap<>();
                    l.put("face", moeda(rs, "face"));
                    l.put("agentes", rs.getLong("agentes"));
                    contagens(rs, l);
                    return l;
                });
    }

    public long contarPrestacoes(Recorte r) {
        Long n = jdbc.queryForObject("SELECT count(*) FROM tb_prestacao_contas p" + r.where(), r.parametros(),
                Long.class);
        return n == null ? 0 : n;
    }

    /** Valor por mês para cada agente do recorte. */
    public List<ValorMensal> mensalPorAgente(Recorte r) {
        return mensal(r, "p.agente_id", "a.nome", "JOIN tb_agente a ON a.agente_id = p.agente_id");
    }

    /** Valor por mês para cada congregação do recorte. */
    public List<ValorMensal> mensalPorCongregacao(Recorte r) {
        return mensal(r, "p.congregacao_id", "c.nome", "JOIN tb_congregacao c ON c.congregacao_id = p.congregacao_id");
    }

    private List<ValorMensal> mensal(Recorte r, String chave, String nome, String juncao) {
        return jdbc.query("SELECT " + chave + "::text AS chave, " + nome + " AS nome, "
                + "to_char(p.data_prestacao, 'YYYY-MM') AS mes, sum(p.valor_total) AS valor "
                + "FROM tb_prestacao_contas p " + juncao + r.where() + " GROUP BY 1, 2, 3", r.parametros(),
                (rs, i) -> new ValorMensal(rs.getString("chave"), rs.getString("nome"),
                        YearMonth.parse(rs.getString("mes")), moeda(rs, "valor")));
    }

    public Optional<String> nomeDaArea(UUID id) {
        return nome("SELECT nome FROM tb_area WHERE area_id = :id", id);
    }

    public Optional<String> nomeDaCongregacao(UUID id) {
        return nome("SELECT nome FROM tb_congregacao WHERE congregacao_id = :id", id);
    }

    public Optional<String> nomeDoAgente(UUID id) {
        return nome("SELECT nome FROM tb_agente WHERE agente_id = :id", id);
    }

    private Optional<String> nome(String sql, UUID id) {
        return jdbc.queryForList(sql, new MapSqlParameterSource("id", id), String.class).stream().findFirst();
    }

    private static void contagens(ResultSet rs, Map<String, Object> l) throws SQLException {
        l.put("prestacoes", rs.getLong("prestacoes"));
        l.put("taloes", rs.getLong("taloes"));
        l.put("folhas", rs.getLong("folhas"));
        l.put("valor", moeda(rs, "valor"));
    }

    private static BigDecimal moeda(ResultSet rs, String coluna) throws SQLException {
        BigDecimal v = rs.getBigDecimal(coluna);
        return (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP);
    }
}
