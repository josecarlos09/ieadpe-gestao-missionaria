package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Importação de planilhas: detecção de colunas, prévia com erros e duplicidades, confirmação e repetição. */
class ImportacaoControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    jakarta.persistence.EntityManagerFactory emf;

    String token;
    String sufixo;

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
        sufixo = UUID.randomUUID().toString().substring(0, 6);
    }

    /** Planilha com uma linha de título solta, o cabeçalho, as linhas e uma linha vazia no meio. */
    private static byte[] planilha(List<String> cabecalho, List<List<Object>> linhas) throws Exception {
        try (var wb = new XSSFWorkbook(); var saida = new ByteArrayOutputStream()) {
            Sheet aba = wb.createSheet("Dados");
            CellStyle data = wb.createCellStyle();
            data.setDataFormat(wb.createDataFormat().getFormat("dd/mm/yyyy"));
            int n = 0;
            Row h = aba.createRow(n++);
            for (int i = 0; i < cabecalho.size(); i++) h.createCell(i).setCellValue(cabecalho.get(i));
            for (List<Object> l : linhas) {
                if (l.isEmpty()) { n++; continue; }
                Row r = aba.createRow(n++);
                for (int i = 0; i < l.size(); i++) {
                    Object v = l.get(i);
                    if (v == null) continue;
                    var c = r.createCell(i);
                    if (v instanceof Number num) c.setCellValue(num.doubleValue());
                    else if (v instanceof LocalDate d) { c.setCellValue(d); c.setCellStyle(data); }
                    else c.setCellValue(v.toString());
                }
            }
            wb.write(saida);
            return saida.toByteArray();
        }
    }

    private ResultActions enviar(String tipo, String nome, byte[] arquivo) throws Exception {
        return mvc.perform(multipart("/importacoes").file(new MockMultipartFile("arquivo", nome,
                        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", arquivo))
                .param("tipo", tipo).header("Authorization", bearer(token)));
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    /** Envia, valida com o mapeamento sugerido e devolve o id. */
    private String enviarEValidar(String tipo, byte[] arquivo) throws Exception {
        String r = enviar(tipo, "dados-" + sufixo + ".xlsx", arquivo).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$.id");
        Map<String, String> sugerido = JsonPath.read(r, "$.mapeamento");
        StringBuilder m = new StringBuilder("{\"mapeamento\":{");
        sugerido.forEach((k, v) -> m.append('"').append(k).append("\":\"").append(v).append("\","));
        m.setLength(m.length() - 1);
        postar("/importacoes/" + id + "/previa", m + "}}").andExpect(status().isOk());
        return id;
    }

    @Test
    void agentesComColunasDetectadasDuplicidadeEErro() throws Exception {
        String nome = "Agente Importado " + sufixo;
        byte[] arquivo = planilha(List.of("Nome do agente", "Congregação", "Área", "Telefone"), List.of(
                List.of(nome, "Congregação Nova " + sufixo, "Área Nova " + sufixo, "(81) 99999-0000"),
                List.of(),
                List.of(nome, "Congregação Nova " + sufixo, "Área Nova " + sufixo, ""),
                java.util.Arrays.asList(null, "Congregação Nova " + sufixo, "Área Nova " + sufixo, "")));
        String r = enviar("AGENTES", "agentes.xlsx", arquivo).andExpect(status().isCreated())
                .andExpect(jsonPath("$.situacao").value("ENVIADA"))
                .andExpect(jsonPath("$.colunas.length()").value(4))
                .andExpect(jsonPath("$.mapeamento.nome").value("Nome do agente"))
                .andExpect(jsonPath("$.mapeamento.congregacao").value("Congregação"))
                .andExpect(jsonPath("$.mapeamento.area").value("Área"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$.id");
        postar("/importacoes/" + id + "/previa", "{\"mapeamento\":{\"nome\":\"Nome do agente\","
                + "\"congregacao\":\"Congregação\",\"area\":\"Área\",\"telefone\":\"Telefone\"}}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("VALIDADA"))
                .andExpect(jsonPath("$.linhasTotal").value(3))
                .andExpect(jsonPath("$.linhasValidas").value(1))
                .andExpect(jsonPath("$.linhasDuplicadas").value(1))
                .andExpect(jsonPath("$.linhasErro").value(1));
        mvc.perform(get("/importacoes/" + id + "/linhas").param("situacao", "ERRO")
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content[0].numeroLinha").value(5))
                .andExpect(jsonPath("$.content[0].mensagens[0]").isNotEmpty());
        postar("/importacoes/" + id + "/confirmacao", "{}").andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("CONCLUIDA"))
                .andExpect(jsonPath("$.linhasImportadas").value(1));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_agente WHERE nome = ?", Integer.class, nome))
                .isEqualTo(1);
        postar("/importacoes/" + id + "/confirmacao", "{}").andExpect(status().isConflict());
    }

    @Test
    void prestacoesComDataEmTextoValorComCifraoTotalErradoEDuplicada() throws Exception {
        AgenteModel ag = cadastros.agente("Importa " + sufixo);
        String numero = "I" + sufixo;
        String t = JsonPath.read(postar("/taloes", "{\"numero\":\"" + numero + "\",\"valorFace\":10}")
                .andReturn().getResponse().getContentAsString(), "$.id");
        postar("/taloes/" + t + "/associacao", "{\"agenteId\":\"" + ag.getAgenteId() + "\"}");
        LocalDate dia = LocalDate.now().minusDays(3);
        String diaTexto = String.format("%02d/%02d/%d", dia.getDayOfMonth(), dia.getMonthValue(), dia.getYear());
        byte[] arquivo = planilha(List.of("Data", "Nº do talão", "Valor da folha", "Agente", "Folhas", "Total"),
                List.of(List.of(dia, numero, "R$ 10,00", ag.getNome(), 3, "R$ 30,00"),
                        List.of(diaTexto, numero, 10, ag.getNome(), 2, 25),
                        List.of(diaTexto, numero, 10, ag.getNome(), 3, 30)));
        String id = enviarEValidar("PRESTACOES", arquivo);
        mvc.perform(get("/importacoes/" + id).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.linhasValidas").value(1))
                .andExpect(jsonPath("$.linhasErro").value(1))
                .andExpect(jsonPath("$.linhasDuplicadas").value(1));
        postar("/importacoes/" + id + "/confirmacao", "{}").andExpect(status().isOk())
                .andExpect(jsonPath("$.linhasImportadas").value(1));
        assertThat(jdbc.queryForObject("SELECT sum(valor_total) FROM tb_prestacao_contas WHERE talao_id = ?::uuid "
                + "AND origem = 'IMPORTACAO' AND importacao_id = ?::uuid", Double.class, t, id)).isEqualTo(30.0);

        // A mesma prestação de novo, em outro arquivo: agora existe no banco, então é duplicada.
        String id2 = enviarEValidar("PRESTACOES", planilha(List.of("Data", "Talão", "Valor", "Agente", "Folhas"),
                List.of(List.of(dia, numero, 10, ag.getNome(), 3))));
        mvc.perform(get("/importacoes/" + id2).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.linhasDuplicadas").value(1)).andExpect(jsonPath("$.linhasValidas").value(0));
    }

    @Test
    void taloesSaoCadastradosEEntreguesAoAgente() throws Exception {
        AgenteModel ag = cadastros.agente("Talões " + sufixo);
        String id = enviarEValidar("TALOES", planilha(List.of("Número", "Valor", "Agente"),
                List.of(List.of("T1" + sufixo, 20, ag.getNome()), List.of("T2" + sufixo, "50", ""),
                        List.of("T3" + sufixo, 7, ""))));
        mvc.perform(get("/importacoes/" + id).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.linhasValidas").value(2)).andExpect(jsonPath("$.linhasErro").value(1));
        postar("/importacoes/" + id + "/confirmacao", "{}").andExpect(jsonPath("$.linhasImportadas").value(2));
        assertThat(jdbc.queryForObject("SELECT situacao FROM tb_talao WHERE numero = ?", String.class, "T1" + sufixo))
                .isEqualTo("COM_AGENTE");
        assertThat(jdbc.queryForObject("SELECT situacao FROM tb_talao WHERE numero = ?", String.class, "T2" + sufixo))
                .isEqualTo("DISPONIVEL");
    }

    @Test
    void mesmoArquivoJaImportadoPedeConfirmacao() throws Exception {
        byte[] arquivo = planilha(List.of("Número", "Valor"), List.of(List.of("R" + sufixo, 2)));
        String id = enviarEValidar("TALOES", arquivo);
        postar("/importacoes/" + id + "/confirmacao", "{}").andExpect(status().isOk());
        String r = enviar("TALOES", "de-novo.xlsx", arquivo).andExpect(status().isCreated())
                .andExpect(jsonPath("$.jaImportado").value(true)).andReturn().getResponse().getContentAsString();
        String id2 = JsonPath.read(r, "$.id");
        postar("/importacoes/" + id2 + "/previa", "{\"mapeamento\":{\"numero\":\"Número\",\"valorFace\":\"Valor\"}}");
        postar("/importacoes/" + id2 + "/confirmacao", "{}").andExpect(status().isConflict());
        postar("/importacoes/" + id2 + "/confirmacao", "{\"confirmarRepeticao\":true}").andExpect(status().isOk())
                .andExpect(jsonPath("$.linhasImportadas").value(0));
    }

    @Test
    void modeloERecusaDeArquivoQueNaoEPlanilha() throws Exception {
        for (String tipo : List.of("AGENTES", "TALOES", "PRESTACOES")) {
            byte[] modelo = mvc.perform(get("/importacoes/modelo/" + tipo).header("Authorization", bearer(token)))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
            try (var wb = new XSSFWorkbook(new ByteArrayInputStream(modelo))) {
                assertThat(wb.getSheetAt(0).getRow(0).getCell(0).getStringCellValue()).isNotBlank();
            }
        }
        enviar("AGENTES", "texto.xlsx", "nome;cpf".getBytes()).andExpect(status().isUnprocessableEntity());
        mvc.perform(get("/importacoes").header("Authorization", bearer(token))).andExpect(status().isOk());
    }

    @Test
    void listagemEDetalheNaoCarregamOArquivoGuardado() throws Exception {
        String r = enviar("TALOES", "leve-" + sufixo + ".xlsx", planilha(List.of("Número", "Valor da folha"),
                List.of(List.of("L" + sufixo, 10)))).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$.id");
        org.hibernate.stat.Statistics estatisticas =
                emf.unwrap(org.hibernate.SessionFactory.class).getStatistics();
        estatisticas.setStatisticsEnabled(true);
        estatisticas.clear();

        mvc.perform(get("/importacoes").header("Authorization", bearer(token))).andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].arquivoNome").exists());
        mvc.perform(get("/importacoes/" + id).header("Authorization", bearer(token))).andExpect(status().isOk())
                .andExpect(jsonPath("$.arquivoNome").value("leve-" + sufixo + ".xlsx"))
                .andExpect(jsonPath("$.enviadoPor").exists());

        // A planilha (até 5 MB) só é lida na prévia e na confirmação, nunca para listar ou mostrar.
        assertThat(estatisticas.getEntityStatistics("Api.Missoes.models.ImportacaoModel").getLoadCount())
                .isZero();
        estatisticas.setStatisticsEnabled(false);
    }
}
