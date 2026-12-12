package Api.Missoes.services;

import Api.Missoes.dtos.AuditoriaDetalheDto;
import Api.Missoes.dtos.AuditoriaResumoDto;
import Api.Missoes.dtos.PaginaAuditoriaDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;
import Api.Missoes.exceptions.NotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.node.ObjectNode;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Consulta do histórico de operações (a gravação fica em {@link AuditoriaService}). Feita em SQL direto porque a
 * tabela cresce sem parar: a lista lê só as colunas que mostra (nunca o JSON de antes/depois), a contagem tem teto
 * para não percorrer a tabela inteira a cada página, e o detalhe de um registro só é lido quando pedido.
 */
@Service
public class AuditoriaConsultaService {

    /** Teto da contagem de registros: além disso a tela mostra "mais de 10.000" e pede um filtro. */
    public static final int LIMITE_CONTAGEM = 10_000;
    private static final int TAMANHO_MAXIMO = 100;
    private static final String MASCARA = "••••••";
    private static final Pattern CHAVE_SENSIVEL =
            Pattern.compile("(?i).*(senha|password|token|hash|segredo|secret|credencial).*");

    private static final String COLUNAS_RESUMO = "a.auditoria_id, a.data_hora, a.usuario_login, a.operacao, "
            + "a.entidade, a.registro_id, a.resultado, (a.antes IS NOT NULL OR a.depois IS NOT NULL) AS tem_detalhes, "
            + "(a.antes IS NOT NULL AND a.depois IS NOT NULL) AS alteracao";

    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final int periodoMaximoDias;

    public AuditoriaConsultaService(NamedParameterJdbcTemplate jdbc, ObjectMapper objectMapper, Clock clock,
                                    @Value("${aplicacao.relatorios.periodo-maximo-dias:366}") int periodoMaximoDias) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
        this.clock = clock;
        this.periodoMaximoDias = periodoMaximoDias;
    }

    /**
     * Filtros da tela, todos opcionais. {@code usuarioLogin} acha os logins que começam com o texto (sem diferença
     * de maiúsculas); o período é inclusivo, em datas do fuso da aplicação.
     */
    public record Filtro(String usuarioLogin, OperacaoAuditoria operacao, ResultadoAuditoria resultado,
                         String entidade, String registroId, LocalDate desde, LocalDate ate) {
    }

    @Transactional(readOnly = true)
    public PaginaAuditoriaDto listar(Filtro filtro, int pagina, int tamanho, boolean maisAntigasPrimeiro) {
        int tamanhoValido = Math.clamp(tamanho, 1, TAMANHO_MAXIMO);
        int paginaValida = Math.max(pagina, 0);
        MapSqlParameterSource p = new MapSqlParameterSource();
        String where = where(filtro, p);

        p.addValue("teto", LIMITE_CONTAGEM + 1);
        Long contados = jdbc.queryForObject("SELECT count(*) FROM (SELECT 1 FROM tb_auditoria" + where
                + " LIMIT :teto) s", p, Long.class);
        long contagem = contados == null ? 0 : contados;
        boolean limitado = contagem > LIMITE_CONTAGEM;
        long total = Math.min(contagem, LIMITE_CONTAGEM);

        long deslocamento = (long) paginaValida * tamanhoValido;
        List<AuditoriaResumoDto> itens = List.of();
        if (deslocamento < total) {
            p.addValue("limite", tamanhoValido).addValue("deslocamento", deslocamento);
            String ordem = maisAntigasPrimeiro ? "ASC" : "DESC";
            // Deferred join: a página (ids) sai do índice (data_hora, auditoria_id) e só as linhas mostradas são
            // lidas da tabela, mesmo nas páginas mais fundas.
            itens = jdbc.query("SELECT " + COLUNAS_RESUMO + " FROM tb_auditoria a JOIN (SELECT auditoria_id, "
                    + "data_hora FROM tb_auditoria" + where + " ORDER BY data_hora " + ordem + ", auditoria_id "
                    + ordem + " LIMIT :limite OFFSET :deslocamento) pagina USING (auditoria_id) ORDER BY "
                    + "pagina.data_hora " + ordem + ", a.auditoria_id " + ordem, p, AuditoriaConsultaService::resumo);
        }
        int paginas = (int) ((total + tamanhoValido - 1) / tamanhoValido);
        return new PaginaAuditoriaDto(itens,
                new PaginaAuditoriaDto.Pagina(tamanhoValido, paginaValida, total, paginas), limitado);
    }

    @Transactional(readOnly = true)
    public AuditoriaDetalheDto detalhar(UUID id) {
        List<AuditoriaDetalheDto> achados = jdbc.query("SELECT auditoria_id, data_hora, usuario_login, operacao, "
                        + "entidade, registro_id, resultado, antes::text AS antes, "
                        + "depois::text AS depois FROM tb_auditoria WHERE auditoria_id = :id",
                new MapSqlParameterSource("id", id),
                (rs, i) -> new AuditoriaDetalheDto(rs.getObject("auditoria_id", UUID.class),
                        rs.getObject("data_hora", OffsetDateTime.class), rs.getString("usuario_login"),
                        OperacaoAuditoria.valueOf(rs.getString("operacao")), rs.getString("entidade"),
                        rs.getString("registro_id"), ResultadoAuditoria.valueOf(rs.getString("resultado")),
                        semCredenciais(rs.getString("antes")),
                        semCredenciais(rs.getString("depois"))));
        if (achados.isEmpty()) {
            throw new NotFoundException("Registro do histórico não encontrado.");
        }
        return achados.getFirst();
    }

    private String where(Filtro f, MapSqlParameterSource p) {
        validarPeriodo(f.desde(), f.ate());
        List<String> condicoes = new ArrayList<>();
        if (f.usuarioLogin() != null && !f.usuarioLogin().isBlank()) {
            condicoes.add("lower(usuario_login) LIKE :login");
            p.addValue("login", escaparLike(f.usuarioLogin().trim().toLowerCase(Locale.ROOT)) + "%");
        }
        if (f.operacao() != null) {
            condicoes.add("operacao = :operacao");
            p.addValue("operacao", f.operacao().name());
        }
        if (f.resultado() != null) {
            // Literal (não parâmetro) para o planejador usar o índice parcial das falhas.
            condicoes.add("resultado = '" + f.resultado().name() + "'");
        }
        if (f.entidade() != null && !f.entidade().isBlank()) {
            condicoes.add("entidade = :entidade");
            p.addValue("entidade", f.entidade().trim());
        }
        if (f.registroId() != null && !f.registroId().isBlank()) {
            condicoes.add("registro_id = :registroId");
            p.addValue("registroId", f.registroId().trim());
        }
        if (f.desde() != null) {
            condicoes.add("data_hora >= :inicio");
            p.addValue("inicio", f.desde().atStartOfDay(clock.getZone()).toOffsetDateTime());
        }
        if (f.ate() != null) {
            condicoes.add("data_hora < :fim");
            p.addValue("fim", f.ate().plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime());
        }
        return condicoes.isEmpty() ? "" : " WHERE " + String.join(" AND ", condicoes);
    }

    private void validarPeriodo(LocalDate desde, LocalDate ate) {
        if (desde == null || ate == null) {
            return;
        }
        if (ate.isBefore(desde)) {
            throw new IllegalArgumentException("A data final (" + ate + ") não pode ser anterior à inicial ("
                    + desde + ").");
        }
        if (ChronoUnit.DAYS.between(desde, ate) + 1 > periodoMaximoDias) {
            throw new IllegalArgumentException("O período pode ter no máximo " + periodoMaximoDias + " dias.");
        }
    }

    /** % e _ digitados valem como texto, não como curinga. */
    private static String escaparLike(String texto) {
        return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private static AuditoriaResumoDto resumo(ResultSet rs, int linha) throws SQLException {
        return new AuditoriaResumoDto(rs.getObject("auditoria_id", UUID.class),
                rs.getObject("data_hora", OffsetDateTime.class), rs.getString("usuario_login"),
                OperacaoAuditoria.valueOf(rs.getString("operacao")), rs.getString("entidade"),
                rs.getString("registro_id"), ResultadoAuditoria.valueOf(rs.getString("resultado")),
                rs.getBoolean("tem_detalhes"), rs.getBoolean("alteracao"));
    }

    /**
     * Os retratos gravados já vêm sem credenciais; isto é a segunda barreira: qualquer campo com nome de senha,
     * token ou hash sai mascarado, em qualquer nível do JSON.
     */
    String semCredenciais(String json) {
        if (json == null) {
            return null;
        }
        try {
            JsonNode raiz = objectMapper.readTree(json);
            mascarar(raiz);
            return objectMapper.writeValueAsString(raiz);
        } catch (JacksonException e) {
            // JSON gravado pelo próprio sistema; se um dia vier ilegível, não arrisca mostrar o conteúdo.
            return null;
        }
    }

    private static void mascarar(JsonNode no) {
        if (no instanceof ObjectNode objeto) {
            for (String campo : List.copyOf(objeto.propertyNames())) {
                if (CHAVE_SENSIVEL.matcher(campo).matches()) {
                    objeto.put(campo, MASCARA);
                } else {
                    mascarar(objeto.get(campo));
                }
            }
        } else if (no != null && no.isArray()) {
            no.forEach(AuditoriaConsultaService::mascarar);
        }
    }
}
