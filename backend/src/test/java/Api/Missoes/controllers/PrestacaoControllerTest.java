package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Prestação de contas: lançamento por agente, finalização do talão e exclusão (não existe estorno). */
class PrestacaoControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    @Autowired
    JdbcTemplate jdbc;

    String token;

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private ResultActions excluir(String prestacaoId) throws Exception {
        return mvc.perform(delete("/prestacoes/" + prestacaoId).header("Authorization", bearer(token)));
    }

    private String talaoCom(UUID agente, int valor) throws Exception {
        String numero = "P" + UUID.randomUUID().toString().substring(0, 7);
        String r = postar("/taloes", "{\"numero\":\"" + numero + "\",\"valorFace\":" + valor + "}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$.id");
        postar("/taloes/" + id + "/associacao", "{\"agenteId\":\"" + agente + "\"}").andExpect(status().isOk());
        return id;
    }

    private static String item(String talao, int folhas, boolean finaliza) {
        return "{\"talaoId\":\"" + talao + "\",\"quantidadeFolhas\":" + folhas + ",\"finalizaTalao\":" + finaliza + "}";
    }

    private ResultActions registrar(UUID agente, String data, String... itens) throws Exception {
        String dataJson = data == null ? "" : "\"dataPrestacao\":\"" + data + "\",";
        return postar("/prestacoes", "{" + dataJson + "\"agenteId\":\"" + agente + "\",\"itens\":["
                + String.join(",", itens) + "]}");
    }

    @Test
    void registraLoteECalculaTotal() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t10 = talaoCom(ag.getAgenteId(), 10);
        String t50 = talaoCom(ag.getAgenteId(), 50);
        registrar(ag.getAgenteId(), null, item(t10, 7, false), item(t50, 2, false))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].valorUnitario").value(10.0))
                .andExpect(jsonPath("$[0].valorTotal").value(70.0))
                .andExpect(jsonPath("$[1].valorTotal").value(100.0))
                .andExpect(jsonPath("$[0].dataPrestacao").value(LocalDate.now().toString()))
                .andExpect(jsonPath("$[0].congregacao.nome").value(ag.getCongregacao().getNome()))
                .andExpect(jsonPath("$[0].estornada").doesNotExist())
                .andExpect(jsonPath("$[0].motivoEstorno").doesNotExist());
        mvc.perform(get("/prestacoes/total").param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantidade").value(2))
                .andExpect(jsonPath("$.folhas").value(9))
                .andExpect(jsonPath("$.valor").value(170.0));
        // O talão continua com a agente: as folhas que sobraram seguem com ela.
        mvc.perform(get("/taloes/" + t10).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.situacao").value("COM_AGENTE"));
    }

    @Test
    void talaoDeOutroAgente409ENadaGravado() throws Exception {
        AgenteModel ana = cadastros.agente("Ana");
        AgenteModel bia = cadastros.agente("Bia");
        String daAna = talaoCom(ana.getAgenteId(), 10);
        String daBia = talaoCom(bia.getAgenteId(), 10);
        registrar(ana.getAgenteId(), null, item(daAna, 3, false), item(daBia, 3, false))
                .andExpect(status().isConflict());
        mvc.perform(get("/prestacoes").param("agenteId", ana.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.page.totalElements").value(0));
    }

    @Test
    void finalizaTalaoEncerraAssociacao() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 20);
        registrar(ag.getAgenteId(), null, item(t, 5, true)).andExpect(status().isCreated());
        mvc.perform(get("/taloes/" + t).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.situacao").value("FINALIZADO"));
        registrar(ag.getAgenteId(), null, item(t, 1, false)).andExpect(status().isConflict());
    }

    @Test
    void dataFutura422EQuantidadeZero400() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 10);
        registrar(ag.getAgenteId(), LocalDate.now().plusDays(1).toString(), item(t, 1, false))
                .andExpect(status().isUnprocessableEntity());
        registrar(ag.getAgenteId(), null, item(t, 0, false)).andExpect(status().isBadRequest());
    }

    @Test
    void exclusaoQueReabririaTalaoDeAgenteInativo409() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 20);
        String r = registrar(ag.getAgenteId(), null, item(t, 5, true)).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$[0].id");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .patch("/agentes/" + ag.getAgenteId() + "/situacao").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"INATIVO\"}"))
                .andExpect(status().isOk());
        excluir(id).andExpect(status().isConflict());
        mvc.perform(get("/prestacoes/" + id).header("Authorization", bearer(token))).andExpect(status().isOk());
        mvc.perform(get("/taloes/" + t).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.situacao").value("FINALIZADO"));
    }

    @Test
    void extratoDoTalaoTrazAsPrestacoes() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 50);
        registrar(ag.getAgenteId(), null, item(t, 3, false)).andExpect(status().isCreated());
        byte[] pdf = mvc.perform(get("/taloes/" + t + "/extrato.pdf").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        try (var doc = org.apache.pdfbox.Loader.loadPDF(pdf)) {
            String texto = new org.apache.pdfbox.text.PDFTextStripper().getText(doc);
            org.assertj.core.api.Assertions.assertThat(texto).contains("Prestações de contas").contains("150,00").contains("Total recebido");
        }
    }

    @Test
    void exclusaoApagaEReabreTalaoFinalizado() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 20);
        String r = registrar(ag.getAgenteId(), null, item(t, 5, true)).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$[0].id");
        excluir(id).andExpect(status().isNoContent());
        mvc.perform(get("/prestacoes/" + id).header("Authorization", bearer(token))).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE operacao = 'PRESTACAO_EXCLUIDA' "
                + "AND registro_id = ?", Integer.class, id)).isEqualTo(1);
        mvc.perform(get("/taloes/" + t).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.situacao").value("COM_AGENTE"))
                .andExpect(jsonPath("$.agenteAtual.id").value(ag.getAgenteId().toString()));
        mvc.perform(get("/prestacoes/total").param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.valor").value(0.0));
        mvc.perform(get("/prestacoes").param("agenteId", ag.getAgenteId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.page.totalElements").value(0));
        // O estorno não existe mais.
        postar("/prestacoes/" + UUID.randomUUID() + "/estorno", "{\"motivo\":\"erro\"}")
                .andExpect(status().is4xxClientError());
    }

    @Test
    void exclusaoDuplaEmParaleloApagaUmaVez() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 10);
        String r = registrar(ag.getAgenteId(), null, item(t, 2, false)).andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$[0].id");
        Callable<Integer> apagar = () -> excluir(id).andReturn().getResponse().getStatus();
        try (var pool = Executors.newFixedThreadPool(2)) {
            var a = pool.submit(apagar);
            var b = pool.submit(apagar);
            assertThat(new int[]{a.get(), b.get()}).containsExactlyInAnyOrder(204, 404);
        }
    }

    @Test
    void agenteVeSoAsProprias() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        AgenteModel eu = cadastros.agente("Eu", u);
        AgenteModel outro = cadastros.agente("Outro");
        registrar(eu.getAgenteId(), null, item(talaoCom(eu.getAgenteId(), 10), 3, false));
        registrar(outro.getAgenteId(), null, item(talaoCom(outro.getAgenteId(), 10), 4, false));
        String agente = usuarios.token(mvc, u);
        mvc.perform(get("/me/prestacoes").header("Authorization", bearer(agente)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].quantidadeFolhas").value(3));
        mvc.perform(get("/me/resumo").header("Authorization", bearer(agente)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.valorMes").value(30.0))
                .andExpect(jsonPath("$.taloesComigo").value(1));
        mvc.perform(get("/prestacoes").header("Authorization", bearer(agente))).andExpect(status().isForbidden());
        postar("/prestacoes", "{}").andExpect(status().isBadRequest());
    }

    @Test
    void filtrosPorPeriodoEArea() throws Exception {
        AgenteModel ag = cadastros.agente("Ana");
        String t = talaoCom(ag.getAgenteId(), 10);
        String ontem = LocalDate.now().minusDays(1).toString();
        registrar(ag.getAgenteId(), ontem, item(t, 1, false)).andExpect(status().isCreated());
        registrar(ag.getAgenteId(), null, item(t, 2, false)).andExpect(status().isCreated());
        mvc.perform(get("/prestacoes").param("areaId", ag.getArea().getId().toString())
                        .param("desde", LocalDate.now().toString()).param("ate", LocalDate.now().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].quantidadeFolhas").value(2));
        mvc.perform(get("/prestacoes").param("desde", LocalDate.now().toString())
                        .param("ate", LocalDate.now().minusDays(3).toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isUnprocessableEntity());
    }
}
