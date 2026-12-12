package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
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

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Congregação pertence a uma área; exclusão só do que ninguém usa; a área do agente segue a da congregação. */
class AreaCongregacaoVinculoControllerTest extends IntegracaoBase {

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

    private static String unico(String base) {
        return base + " " + UUID.randomUUID().toString().substring(0, 6);
    }

    private String criar(String rota, String corpo) throws Exception {
        String resposta = mvc.perform(post(rota).header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(resposta, "$.id");
    }

    private String area(String nome) throws Exception {
        return criar("/areas", "{\"nome\":\"" + nome + "\"}");
    }

    private String congregacao(String nome, String areaId) throws Exception {
        return criar("/congregacoes", "{\"nome\":\"" + nome + "\",\"areaId\":\"" + areaId + "\"}");
    }

    @Test
    void congregacaoExigeAreaValidaEAtiva() throws Exception {
        mvc.perform(post("/congregacoes").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"" + unico("Sem área") + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalhesErro.areaId").value("Escolha a área."));
        mvc.perform(post("/congregacoes").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"" + unico("Fantasma") + "\",\"areaId\":\"" + UUID.randomUUID() + "\"}"))
                .andExpect(status().isNotFound());
        String inativa = area(unico("Inativa"));
        mvc.perform(patch("/areas/" + inativa + "/ativo").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":false}")).andExpect(status().isOk());
        mvc.perform(post("/congregacoes").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"" + unico("Na inativa") + "\",\"areaId\":\"" + inativa + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.mensagemErro").value(containsString("inativa")));
    }

    @Test
    void listagemMostraAreaDaCongregacaoFiltraPorAreaEContaCongregacoesDaArea() throws Exception {
        String nomeArea = unico("Agreste");
        String areaId = area(nomeArea);
        String nomeCong = unico("Vila Nova");
        congregacao(nomeCong, areaId);
        congregacao(unico("Centro"), areaId);
        congregacao(unico("Outra"), area(unico("Sertão")));

        mvc.perform(get("/congregacoes").param("areaId", areaId).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[?(@.nome == '" + nomeCong + "')].area.nome").value(nomeArea));
        mvc.perform(get("/areas").param("nome", nomeArea).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content[0].totalCongregacoes").value(2));
    }

    @Test
    void editarTrocaAAreaEAuditoriaGuardaAAreaAntesEDepois() throws Exception {
        String de = unico("Leste");
        String para = unico("Oeste");
        String id = congregacao(unico("Matriz"), area(de));
        String paraId = area(para);
        mvc.perform(put("/congregacoes/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"Matriz " + id.substring(0, 6) + "\",\"areaId\":\"" + paraId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.area.id").value(paraId));
        String antes = jdbc.queryForObject("SELECT antes->>'area' FROM tb_auditoria WHERE operacao = "
                + "'CONGREGACAO_ALTERADA' AND registro_id = ?", String.class, id);
        String depois = jdbc.queryForObject("SELECT depois->>'area' FROM tb_auditoria WHERE operacao = "
                + "'CONGREGACAO_ALTERADA' AND registro_id = ?", String.class, id);
        assertThat(antes).isEqualTo(de);
        assertThat(depois).isEqualTo(para);
    }

    @Test
    void excluiOQueNinguemUsaEAudita() throws Exception {
        String areaId = area(unico("Provisória"));
        String congId = congregacao(unico("Provisória"), areaId);
        mvc.perform(delete("/congregacoes/" + congId).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/areas/" + areaId).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/areas/" + areaId).header("Authorization", bearer(token))).andExpect(status().isNotFound());
        Integer auditadas = jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE registro_id IN (?, ?) "
                + "AND operacao IN ('AREA_EXCLUIDA', 'CONGREGACAO_EXCLUIDA') AND antes IS NOT NULL", Integer.class,
                areaId, congId);
        assertThat(auditadas).isEqualTo(2);
    }

    @Test
    void naoExcluiEmUsoEDizPorQuem() throws Exception {
        AgenteModel agente = cadastros.agente("Agente Vínculo");
        String areaId = agente.getArea().getId().toString();
        String congId = agente.getCongregacao().getId().toString();
        mvc.perform(delete("/areas/" + areaId).header("Authorization", bearer(token)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagemErro").value(containsString("1 congregação")))
                .andExpect(jsonPath("$.mensagemErro").value(containsString("1 agente")))
                .andExpect(jsonPath("$.mensagemErro").value(containsString("Inative-a")));
        mvc.perform(delete("/congregacoes/" + congId).header("Authorization", bearer(token)))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_congregacao WHERE congregacao_id = ?::uuid",
                Integer.class, congId)).isEqualTo(1);
    }

    @Test
    void agenteNaoPodeTerAreaDiferenteDaCongregacao() throws Exception {
        String congId = congregacao(unico("Bela Vista"), area(unico("Norte")));
        String outra = area(unico("Sul"));
        mvc.perform(post("/agentes").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\":\"" + unico("Agente") + "\",\"congregacaoId\":\"" + congId
                                + "\",\"areaId\":\"" + outra + "\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.mensagemErro").value(containsString("pertence à área")));
    }

    @Test
    void agenteRecebe403AoExcluir() throws Exception {
        String agente = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(delete("/areas/" + UUID.randomUUID()).header("Authorization", bearer(agente)))
                .andExpect(status().isForbidden());
    }
}
