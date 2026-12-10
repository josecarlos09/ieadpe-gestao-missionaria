package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.io.ByteArrayInputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Relatórios: os cinco tipos em tela e os mesmos totais no PDF e no Excel. */
class RelatorioControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    @Autowired
    JdbcTemplate jdbc;

    String token;
    String hoje = LocalDate.now().toString();

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.FINANCEIRO));
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private void prestar(AgenteModel ag, int valor, int folhas) throws Exception {
        prestarEm(ag, valor, folhas, hoje);
    }

    private void prestarEm(AgenteModel ag, int valor, int folhas, String data) throws Exception {
        String r = postar("/taloes", "{\"numero\":\"R" + UUID.randomUUID().toString().substring(0, 7)
                + "\",\"valorFace\":" + valor + "}").andReturn().getResponse().getContentAsString();
        String talao = JsonPath.read(r, "$.id");
        postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + ag.getAgenteId() + "\"}");
        postar("/prestacoes", "{\"dataPrestacao\":\"" + data + "\",\"agenteId\":\"" + ag.getAgenteId()
                + "\",\"itens\":[{\"talaoId\":\"" + talao + "\",\"quantidadeFolhas\":" + folhas
                + ",\"finalizaTalao\":false}]}").andExpect(status().isCreated());
    }

    @Test
    void historicoMensalNosRelatoriosPorAgenteEPorCongregacao() throws Exception {
        AgenteModel ag = cadastros.agente("Histórico");
        LocalDate h = LocalDate.parse(hoje);
        LocalDate mesPassado = h.minusMonths(1).withDayOfMonth(10);
        prestarEm(ag, 10, 2, mesPassado.toString());
        prestarEm(ag, 10, 3, hoje);
        String desde = mesPassado.withDayOfMonth(1).toString();
        for (String tipo : List.of("por-agente", "por-congregacao")) {
            String json = mvc.perform(get("/relatorios/" + tipo).param("desde", desde).param("ate", hoje)
                            .param("agenteId", ag.getAgenteId().toString()).header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.historico.meses.length()").value(2))
                    .andExpect(jsonPath("$.historico.linhas.length()").value(1))
                    .andReturn().getResponse().getContentAsString();
            List<Number> valores = JsonPath.read(json, "$.historico.linhas[0].valores");
            assertThat(valores.stream().map(Number::doubleValue).toList()).as(tipo).containsExactly(20.0, 30.0);
            assertThat(((Number) JsonPath.read(json, "$.historico.linhas[0].total")).doubleValue()).isEqualTo(50.0);
            assertThat(((Number) JsonPath.read(json, "$.totais.valor")).doubleValue()).isEqualTo(50.0);
            List<Number> totaisMes = JsonPath.read(json, "$.historico.totais");
            assertThat(totaisMes.stream().map(Number::doubleValue).toList()).containsExactly(20.0, 30.0);
        }
        mvc.perform(get("/relatorios/por-area").param("desde", hoje).param("ate", hoje)
                .header("Authorization", bearer(token))).andExpect(jsonPath("$.historico").doesNotExist());

        byte[] xlsx = mvc.perform(get("/relatorios/por-agente/arquivo").param("formato", "xlsx").param("desde", desde)
                        .param("ate", hoje).param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            assertThat(wb.getSheet("Histórico mensal")).isNotNull();
        }
        byte[] pdf = mvc.perform(get("/relatorios/por-congregacao/arquivo").param("formato", "pdf")
                        .param("desde", desde).param("ate", hoje).param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = Loader.loadPDF(pdf)) {
            assertThat(new PDFTextStripper().getText(doc)).contains("HISTÓRICO MENSAL");
        }
    }

    @Test
    void cincoTiposEmJson() throws Exception {
        prestar(cadastros.agente("Relatório"), 10, 3);
        for (String tipo : List.of("arrecadacao-periodo", "por-agente", "por-area", "por-congregacao", "geral")) {
            mvc.perform(get("/relatorios/" + tipo).param("desde", hoje).param("ate", hoje)
                            .header("Authorization", bearer(token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.tipo").value(tipo))
                    .andExpect(jsonPath("$.titulo", notNullValue()))
                    .andExpect(jsonPath("$.colunas.length()", greaterThanOrEqualTo(2)))
                    .andExpect(jsonPath("$.linhas.length()", greaterThanOrEqualTo(1)))
                    .andExpect(jsonPath("$.totais.valor", notNullValue()));
        }
        mvc.perform(get("/relatorios/inexistente").param("desde", hoje).param("ate", hoje)
                .header("Authorization", bearer(token))).andExpect(status().isNotFound());
    }

    @Test
    void periodoMaiorQue366Dias422() throws Exception {
        mvc.perform(get("/relatorios/geral").param("desde", LocalDate.now().minusDays(366).toString())
                        .param("ate", hoje).header("Authorization", bearer(token)))
                .andExpect(status().isUnprocessableContent());
        mvc.perform(get("/relatorios/geral").param("desde", LocalDate.now().minusDays(365).toString())
                .param("ate", hoje).header("Authorization", bearer(token))).andExpect(status().isOk());
    }

    @Test
    void totaisIguaisNosTresFormatos() throws Exception {
        AgenteModel ag = cadastros.agente("Conferência");
        prestar(ag, 20, 5);
        prestar(ag, 2, 10);
        String json = mvc.perform(get("/relatorios/por-agente").param("desde", hoje).param("ate", hoje)
                        .param("agenteId", ag.getAgenteId().toString()).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linhas.length()").value(1))
                .andReturn().getResponse().getContentAsString();
        assertThat(((Number) JsonPath.read(json, "$.totais.valor")).doubleValue()).isEqualTo(120.0);
        assertThat(((Number) JsonPath.read(json, "$.totais.folhas")).intValue()).isEqualTo(15);

        byte[] pdf = mvc.perform(get("/relatorios/por-agente/arquivo").param("formato", "pdf").param("desde", hoje)
                        .param("ate", hoje).param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = Loader.loadPDF(pdf)) {
            String texto = new PDFTextStripper().getText(doc);
            assertThat(texto).contains("Total").contains("120,00").contains(ag.getNome());
        }

        byte[] xlsx = mvc.perform(get("/relatorios/por-agente/arquivo").param("formato", "xlsx").param("desde", hoje)
                        .param("ate", hoje).param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet aba = wb.getSheetAt(0);
            Row total = null;
            for (Row r : aba) {
                if (r.getCell(0) != null && "Total".equals(r.getCell(0).toString())) total = r;
            }
            assertThat(total).isNotNull();
            assertThat(total.getCell(total.getLastCellNum() - 1).getNumericCellValue()).isEqualTo(120.0);
        }
    }

    @Test
    void totalDeTaloesNaoContaDuasVezesOTalaoTransferido() throws Exception {
        AgenteModel ana = cadastros.agente("Ana");
        AgenteModel bia = cadastros.agente("Bia");
        String r = postar("/taloes", "{\"numero\":\"T" + UUID.randomUUID().toString().substring(0, 7)
                + "\",\"valorFace\":10}").andReturn().getResponse().getContentAsString();
        String talao = JsonPath.read(r, "$.id");
        postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + ana.getAgenteId() + "\"}");
        postar("/prestacoes", "{\"agenteId\":\"" + ana.getAgenteId() + "\",\"itens\":[{\"talaoId\":\"" + talao
                + "\",\"quantidadeFolhas\":2,\"finalizaTalao\":false}]}").andExpect(status().isCreated());
        postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + bia.getAgenteId() + "\",\"transferir\":true}")
                .andExpect(status().isOk());
        postar("/prestacoes", "{\"agenteId\":\"" + bia.getAgenteId() + "\",\"itens\":[{\"talaoId\":\"" + talao
                + "\",\"quantidadeFolhas\":3,\"finalizaTalao\":false}]}").andExpect(status().isCreated());
        for (String tipo : List.of("por-agente", "por-area", "por-congregacao")) {
            String json = mvc.perform(get("/relatorios/" + tipo).param("desde", hoje).param("ate", hoje)
                    .header("Authorization", bearer(token))).andReturn().getResponse().getContentAsString();
            Integer distintos = jdbc.queryForObject("SELECT count(DISTINCT talao_id) FROM tb_prestacao_contas "
                    + "WHERE NOT estornada AND data_prestacao = ?", Integer.class, LocalDate.parse(hoje));
            assertThat(((Number) JsonPath.read(json, "$.totais.taloes")).intValue()).as(tipo).isEqualTo(distintos);
        }
    }

    @Test
    void geracaoAuditada() throws Exception {
        Integer antes = jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE operacao = 'RELATORIO_GERADO'",
                Integer.class);
        mvc.perform(get("/relatorios/geral/arquivo").param("formato", "xlsx").param("desde", hoje)
                .param("ate", hoje).header("Authorization", bearer(token))).andExpect(status().isOk());
        Integer depois = jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE operacao = 'RELATORIO_GERADO'",
                Integer.class);
        assertThat(depois).isEqualTo(antes + 1);
    }

    @Test
    void agenteNaoGeraRelatorio() throws Exception {
        String agente = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/relatorios/geral").param("desde", hoje).param("ate", hoje)
                .header("Authorization", bearer(agente))).andExpect(status().isForbidden());
    }
}
