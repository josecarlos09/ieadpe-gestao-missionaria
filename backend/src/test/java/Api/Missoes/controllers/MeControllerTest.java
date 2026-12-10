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
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Isolamento: o agente só enxerga a si mesmo e aos talões que tem ou teve. */
class MeControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    String admin;

    @BeforeEach
    void preparar() throws Exception {
        admin = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
    }

    record AgenteLogado(AgenteModel agente, String token) {
    }

    private AgenteLogado agenteLogado(String nome) throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        return new AgenteLogado(cadastros.agente(nome, u), usuarios.token(mvc, u));
    }

    private String talaoCom(UUID agente) throws Exception {
        String r = mvc.perform(post("/taloes").header("Authorization", bearer(admin)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"numero\":\"M" + UUID.randomUUID().toString().substring(0, 6) + "\",\"valorFace\":10}"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(r, "$.id");
        entregar(id, agente, false);
        return id;
    }

    private void entregar(String talao, UUID agente, boolean transferir) throws Exception {
        mvc.perform(post("/taloes/" + talao + "/associacao").header("Authorization", bearer(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"agenteId\":\"" + agente + "\",\"transferir\":" + transferir + "}"))
                .andExpect(status().isOk());
    }

    @Test
    void agenteVeSeusDados() throws Exception {
        var ana = agenteLogado("Ana");
        mvc.perform(get("/me/agente").header("Authorization", bearer(ana.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(ana.agente().getAgenteId().toString()))
                .andExpect(jsonPath("$.area.nome").exists());
    }

    @Test
    void usuarioAgenteSemCadastro404() throws Exception {
        String t = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/me/agente").header("Authorization", bearer(t))).andExpect(status().isNotFound());
        mvc.perform(get("/me/taloes").header("Authorization", bearer(t))).andExpect(status().isNotFound());
    }

    @Test
    void agenteVeSoSeusTaloes() throws Exception {
        var ana = agenteLogado("Ana");
        var bia = agenteLogado("Bia");
        String daAna = talaoCom(ana.agente().getAgenteId());
        talaoCom(bia.agente().getAgenteId());
        mvc.perform(get("/me/taloes").header("Authorization", bearer(ana.token())))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].id").value(daAna))
                .andExpect(jsonPath("$.content[0].comigo").value(true));
    }

    @Test
    void agenteNaoVeTalaoDeOutro() throws Exception {
        var ana = agenteLogado("Ana");
        var bia = agenteLogado("Bia");
        String daBia = talaoCom(bia.agente().getAgenteId());
        mvc.perform(get("/me/taloes/" + daBia).header("Authorization", bearer(ana.token())))
                .andExpect(status().isNotFound());
        mvc.perform(get("/me/taloes/" + daBia + "/associacoes").header("Authorization", bearer(ana.token())))
                .andExpect(status().isNotFound());
        mvc.perform(get("/me/taloes/" + UUID.randomUUID()).header("Authorization", bearer(ana.token())))
                .andExpect(status().isNotFound());
    }

    @Test
    void talaoTransferidoContinuaNoHistoricoDoAnteriorSemExporONovo() throws Exception {
        var ana = agenteLogado("Ana");
        var bia = agenteLogado("Bia");
        String talao = talaoCom(ana.agente().getAgenteId());
        entregar(talao, bia.agente().getAgenteId(), true);
        mvc.perform(get("/me/taloes/" + talao).header("Authorization", bearer(ana.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.comigo").value(false))
                .andExpect(jsonPath("$.agenteAtual").doesNotExist());
        mvc.perform(get("/me/taloes/" + talao + "/associacoes").header("Authorization", bearer(ana.token())))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].motivoFim").value("TRANSFERENCIA"));
        mvc.perform(get("/me/taloes").param("situacao", "COM_AGENTE").header("Authorization", bearer(ana.token())))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].comigo").value(false));
    }

    @Test
    void entregasDoAgenteSoAsProprias() throws Exception {
        var ana = agenteLogado("Ana");
        var bia = agenteLogado("Bia");
        String transferido = talaoCom(ana.agente().getAgenteId());
        entregar(transferido, bia.agente().getAgenteId(), true);
        talaoCom(ana.agente().getAgenteId());
        talaoCom(bia.agente().getAgenteId());
        mvc.perform(get("/me/entregas").header("Authorization", bearer(ana.token())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[*].talao.numero").exists())
                .andExpect(jsonPath("$[?(@.motivoFim == 'TRANSFERENCIA')].talao.id").value(transferido))
                .andExpect(jsonPath("$[*].responsavel").doesNotHaveJsonPath());
    }

    @Test
    void administrativoRecebe403EmMe() throws Exception {
        mvc.perform(get("/me/taloes").header("Authorization", bearer(admin))).andExpect(status().isForbidden());
    }
}
