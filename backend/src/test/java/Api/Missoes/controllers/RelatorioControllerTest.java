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

/** Relatórios: os seis tipos em tela e os mesmos totais no PDF e no Excel. */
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
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private void prestar(AgenteModel ag, int valor, int folhas) throws Exception {
        prestarEm(ag, valor, folhas, hoje);
    }

    /** Cria um talão, entrega ao agente e presta contas dele; devolve o número do talão. */
    private String prestarEm(AgenteModel ag, int valor, int folhas, String data) throws Exception {
        String numero = "R" + UUID.randomUUID().toString().substring(0, 7);
        String r = postar("/taloes", "{\"numero\":\"" + numero
                + "\",\"valorFace\":" + valor + "}").andReturn().getResponse().getContentAsString();
        String talao = JsonPath.read(r, "$.id");
        postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + ag.getAgenteId() + "\"}");
        postar("/prestacoes", "{\"dataPrestacao\":\"" + data + "\",\"agenteId\":\"" + ag.getAgenteId()
                + "\",\"itens\":[{\"talaoId\":\"" + talao + "\",\"quantidadeFolhas\":" + folhas
                + ",\"finalizaTalao\":false}]}").andExpect(status().isCreated());
        return numero;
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
            assertThat(new PDFTextStripper().getText(doc)).contains("Histórico mensal");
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
                    + "WHERE data_prestacao = ?", Integer.class, LocalDate.parse(hoje));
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
    void porCongregacaoTrazAAreaDeCadaLinhaSemSubtotaisEBateComPorArea() throws Exception {
        String dia = LocalDate.now().minusDays(300).toString();
        AgenteModel norte = cadastros.agente("Área Norte");
        AgenteModel sul = cadastros.agente("Área Sul");
        prestarEm(norte, 10, 3, dia);
        prestarEm(norte, 20, 1, dia);
        prestarEm(sul, 50, 2, dia);

        String porArea = mvc.perform(get("/relatorios/por-area").param("desde", dia).param("ate", dia)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linhas.length()").value(2))
                .andExpect(jsonPath("$.resumo.areas").value(2))
                .andExpect(jsonPath("$.resumo.agentes").value(2))
                .andExpect(jsonPath("$.resumo.taloes").value(3))
                .andExpect(jsonPath("$.resumo.folhas").value(6))
                .andExpect(jsonPath("$.resumo.valor").value(150.0))
                .andExpect(jsonPath("$.totais.valor").value(150.0))
                .andExpect(jsonPath("$.periodo").value(LocalDate.parse(dia).format(
                        java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy")) + " a "
                        + LocalDate.parse(dia).format(java.time.format.DateTimeFormatter.ofPattern("dd/MM/yyyy"))))
                .andReturn().getResponse().getContentAsString();
        String porCongregacao = mvc.perform(get("/relatorios/por-congregacao").param("desde", dia).param("ate", dia)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.agrupamento").doesNotExist())
                .andExpect(jsonPath("$.colunas[1].chave").value("area"))
                .andExpect(jsonPath("$.linhas.length()").value(2))
                .andExpect(jsonPath("$.totais.valor").value(150.0))
                .andReturn().getResponse().getContentAsString();
        // A soma das congregações de cada área é a linha da área no relatório por área.
        List<String> areas = JsonPath.read(porArea, "$.linhas[*].nome");
        for (String area : areas) {
            List<Double> linha = JsonPath.read(porArea, "$.linhas[?(@.nome == '" + area + "')].valor");
            List<Double> congregacoes = JsonPath.read(porCongregacao, "$.linhas[?(@.area == '" + area + "')].valor");
            assertThat(congregacoes.stream().mapToDouble(Double::doubleValue).sum()).as(area)
                    .isEqualTo(linha.getFirst());
        }

        byte[] pdf = mvc.perform(get("/relatorios/por-congregacao/arquivo").param("formato", "pdf")
                        .param("desde", dia).param("ate", dia).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = Loader.loadPDF(pdf)) {
            String texto = new PDFTextStripper().getText(doc);
            assertThat(texto).contains("IGREJA EVANGÉLICA ASSEMBLEIA DE DEUS EM PERNAMBUCO")
                    .contains("Secretaria de Missões").contains("Arrecadação por congregação")
                    .contains(norte.getArea().getNome()).contains("Total geral").doesNotContain("Subtotal")
                    .contains("R$ 150,00").containsPattern("Página 1 de ?1");
        }
        byte[] xlsx = mvc.perform(get("/relatorios/por-congregacao/arquivo").param("formato", "xlsx")
                        .param("desde", dia).param("ate", dia).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            for (Row r : wb.getSheetAt(0)) {
                assertThat(r.getCell(0) == null ? "" : r.getCell(0).toString()).doesNotContain("Subtotal");
            }
        }
    }

    @Test
    void porTalaoFiltraPeloNumeroNaTelaNoPdfENoExcel() throws Exception {
        String dia = LocalDate.now().minusDays(200).toString();
        AgenteModel ag = cadastros.agente("Por Talão");
        String procurado = prestarEm(ag, 20, 3, dia);
        prestarEm(ag, 10, 1, dia);

        mvc.perform(get("/relatorios/por-talao").param("desde", dia).param("ate", dia)
                        .param("agenteId", ag.getAgenteId().toString()).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linhas.length()").value(2))
                .andExpect(jsonPath("$.totais.valor").value(70.0));
        mvc.perform(get("/relatorios/por-talao").param("desde", dia).param("ate", dia).param("talao", " " + procurado)
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.titulo").value("Arrecadação por talão"))
                .andExpect(jsonPath("$.linhas.length()").value(1))
                .andExpect(jsonPath("$.linhas[0].talao").value(procurado))
                .andExpect(jsonPath("$.linhas[0].agente").value(ag.getNome()))
                .andExpect(jsonPath("$.linhas[0].folhas").value(3))
                .andExpect(jsonPath("$.linhas[0].valor").value(60.0))
                .andExpect(jsonPath("$.resumo.valor").value(60.0))
                .andExpect(jsonPath("$.totais.valor").value(60.0))
                .andExpect(jsonPath("$.filtrosAplicados[0].rotulo").value("Talão"))
                .andExpect(jsonPath("$.filtrosAplicados[0].valor").value("nº " + procurado));
        mvc.perform(get("/relatorios/por-talao").param("desde", dia).param("ate", dia).param("talao", "NAO-EXISTE")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());

        byte[] pdf = mvc.perform(get("/relatorios/por-talao/arquivo").param("formato", "pdf").param("desde", dia)
                        .param("ate", dia).param("talao", procurado).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = Loader.loadPDF(pdf)) {
            assertThat(new PDFTextStripper().getText(doc)).contains(procurado).contains("Talão: nº " + procurado)
                    .contains("R$ 60,00").doesNotContain("R$ 70,00");
        }
        byte[] xlsx = mvc.perform(get("/relatorios/por-talao/arquivo").param("formato", "xlsx").param("desde", dia)
                        .param("ate", dia).param("talao", procurado).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var wb = new XSSFWorkbook(new ByteArrayInputStream(xlsx))) {
            Sheet aba = wb.getSheetAt(0);
            Row total = null;
            int dados = 0;
            for (Row r : aba) {
                if (r.getCell(0) == null) continue;
                if (procurado.equals(r.getCell(0).toString())) dados++;
                if ("Total".equals(r.getCell(0).toString())) total = r;
            }
            assertThat(dados).isEqualTo(1);
            assertThat(total).isNotNull();
            assertThat(total.getCell(7).getNumericCellValue()).isEqualTo(60.0);
        }
    }

    @Test
    void periodoSemPrestacoesDaRelatorioVazioEPdfComAviso() throws Exception {
        mvc.perform(get("/relatorios/arrecadacao-periodo").param("desde", "2001-01-01").param("ate", "2001-01-31")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linhas.length()").value(0))
                .andExpect(jsonPath("$.resumo.valor").value(0.0))
                .andExpect(jsonPath("$.resumo.prestacoes").value(0))
                .andExpect(jsonPath("$.totais.valor").value(0.0))
                .andExpect(jsonPath("$.filtrosAplicados.length()").value(0));
        byte[] pdf = mvc.perform(get("/relatorios/arrecadacao-periodo/arquivo").param("formato", "pdf")
                        .param("desde", "2001-01-01").param("ate", "2001-01-31").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = Loader.loadPDF(pdf)) {
            assertThat(new PDFTextStripper().getText(doc)).contains("Nenhuma prestação de contas encontrada");
        }
    }

    @Test
    void filtroComCadastroInexistente404EFiltroValidoNaFicha() throws Exception {
        mvc.perform(get("/relatorios/por-agente").param("desde", hoje).param("ate", hoje)
                        .param("areaId", UUID.randomUUID().toString()).header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());
        AgenteModel ag = cadastros.agente("Ficha");
        prestar(ag, 10, 1);
        mvc.perform(get("/relatorios/arrecadacao-periodo").param("desde", hoje).param("ate", hoje)
                        .param("agenteId", ag.getAgenteId().toString()).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.linhas.length()").value(1))
                .andExpect(jsonPath("$.filtrosAplicados[0].rotulo").value("Agente"))
                .andExpect(jsonPath("$.filtrosAplicados[0].valor").value(ag.getNome()));
    }

    @Test
    void agenteNaoGeraRelatorio() throws Exception {
        String agente = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/relatorios/geral").param("desde", hoje).param("ate", hoje)
                .header("Authorization", bearer(agente))).andExpect(status().isForbidden());
    }
}
