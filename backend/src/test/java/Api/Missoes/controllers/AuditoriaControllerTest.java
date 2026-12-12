package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuditoriaControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    JdbcTemplate jdbc;

    /** Grava {@code quantidade} operações de um login só (a trilha não aceita UPDATE/DELETE: o login isola o teste). */
    private void gravarVolume(String login, int quantidade, String antes, String depois) {
        jdbc.update("INSERT INTO tb_auditoria (usuario_login, data_hora, operacao, entidade, registro_id, antes, "
                + "depois, resultado) SELECT ?, now() - (g * interval '1 minute'), 'AGENTE_ALTERADO', 'AGENTE', "
                + "g::text, ?::jsonb, ?::jsonb, CASE WHEN g % 10 = 0 THEN 'FALHA' ELSE 'SUCESSO' END "
                + "FROM generate_series(1, ?) g", login, antes, depois, quantidade);
    }

    @Test
    void listaMaisRecentePrimeiroEFiltraPorRegistro() throws Exception {
        UsuarioModel admin = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, admin);
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(patch("/usuarios/" + alvo.getUsuarioId() + "/status").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}")).andExpect(status().isOk());
        mvc.perform(patch("/usuarios/" + alvo.getUsuarioId() + "/status").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"ATIVO\"}")).andExpect(status().isOk());

        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("entidade", "USUARIO").param("registroId", alvo.getUsuarioId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].operacao").value("USUARIO_REATIVADO"))
                .andExpect(jsonPath("$.content[1].operacao").value("USUARIO_INATIVADO"))
                .andExpect(jsonPath("$.content[0].usuarioLogin").value(admin.getLogin()))
                // A lista não carrega o estado do registro: só avisa que há detalhes.
                .andExpect(jsonPath("$.content[0].temDetalhes").value(true))
                .andExpect(jsonPath("$.content[0].alteracao").value(true))
                .andExpect(jsonPath("$.content[0].antes").doesNotExist())
                .andExpect(jsonPath("$.content[0].depois").doesNotExist())
                .andExpect(jsonPath("$.totalLimitado").value(false));
    }

    @Test
    void detalheSobDemandaTrazAntesDepoisERegistroAfetado() throws Exception {
        UsuarioModel admin = usuarios.criar(PerfilUsuario.ADMIN);
        String token = usuarios.token(mvc, admin);
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(patch("/usuarios/" + alvo.getUsuarioId() + "/status").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}")).andExpect(status().isOk());
        String lista = mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("entidade", "USUARIO").param("registroId", alvo.getUsuarioId().toString()))
                .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(lista, "$.content[0].id");
        mvc.perform(get("/auditoria/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.operacao").value("USUARIO_INATIVADO"))
                .andExpect(jsonPath("$.entidade").value("USUARIO"))
                .andExpect(jsonPath("$.registroId").value(alvo.getUsuarioId().toString()))
                .andExpect(jsonPath("$.antes").value(org.hamcrest.Matchers.containsString("\"status\":\"ATIVO\"")))
                .andExpect(jsonPath("$.depois").value(org.hamcrest.Matchers.containsString("\"status\":\"INATIVO\"")))
                // IP e requisição ficam gravados, mas não saem pela API do histórico.
                .andExpect(jsonPath("$.ip").doesNotExist())
                .andExpect(jsonPath("$.requisicaoId").doesNotExist());
        mvc.perform(get("/auditoria/" + UUID.randomUUID()).header("Authorization", bearer(token)))
                .andExpect(status().isNotFound());
    }

    @Test
    void detalheMascaraCamposComNomeDeCredencial() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        String login = "cred-" + UUID.randomUUID().toString().substring(0, 8);
        gravarVolume(login, 1, "{\"senha\":\"segredo123\",\"nome\":\"Ana\"}",
                "{\"tokenAcesso\":\"abc\",\"dados\":{\"senhaHash\":\"x\"},\"nome\":\"Ana\"}");
        String lista = mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", login))
                .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(lista, "$.content[0].id");
        String detalhe = mvc.perform(get("/auditoria/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        org.assertj.core.api.Assertions.assertThat(detalhe).doesNotContain("segredo123").doesNotContain("abc\\\"")
                .contains("Ana");
        org.assertj.core.api.Assertions.assertThat((String) com.jayway.jsonpath.JsonPath.read(detalhe, "$.depois"))
                .doesNotContain("\"x\"").doesNotContain("\"abc\"");
    }

    @Test
    void muitasOperacoesPaginaNoBancoComContagemLimitada() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        String login = "vol-" + UUID.randomUUID().toString().substring(0, 8);
        gravarVolume(login, 10_050, null, null);
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", login)
                        .param("size", "20"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(20)))
                .andExpect(jsonPath("$.page.totalElements").value(10_000))
                .andExpect(jsonPath("$.page.totalPages").value(500))
                .andExpect(jsonPath("$.totalLimitado").value(true))
                // Mais recente primeiro: a de 1 minuto atrás (registro "1").
                .andExpect(jsonPath("$.content[0].registroId").value("1"))
                .andExpect(jsonPath("$.content[0].temDetalhes").value(false))
                .andExpect(jsonPath("$.content[0].alteracao").value(false));
        // Página do meio e mais antigas primeiro.
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", login)
                        .param("page", "3").param("size", "10").param("sort", "dataHora,asc"))
                .andExpect(jsonPath("$.content", hasSize(10)))
                .andExpect(jsonPath("$.content[0].registroId").value("10020"));
        // Além do teto da contagem a página vem vazia, sem erro.
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", login)
                        .param("page", "600").param("size", "20"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content", hasSize(0)));
        // Tamanho de página acima do máximo é limitado a 100.
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", login)
                        .param("size", "5000"))
                .andExpect(jsonPath("$.content", hasSize(100)));
    }

    @Test
    void filtrosCombinadosResultadoUsuarioEPeriodo() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        String login = "Comb-" + UUID.randomUUID().toString().substring(0, 8);
        gravarVolume(login, 100, null, null);
        LocalDate hoje = LocalDate.now();
        // Login pelo começo e sem diferença de maiúsculas; só as falhas (1 em cada 10).
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("usuarioLogin", login.substring(0, 10).toUpperCase()).param("resultado", "FALHA")
                        .param("desde", hoje.minusDays(1).toString()).param("ate", hoje.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(10))
                .andExpect(jsonPath("$.content[*].resultado", everyItem(is("FALHA"))))
                .andExpect(jsonPath("$.totalLimitado").value(false));
        // % e _ digitados são texto, não curinga.
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("usuarioLogin", "%"))
                .andExpect(jsonPath("$.page.totalElements").value(0));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("resultado", "TALVEZ"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void filtraPorOperacaoEUsuario() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, u);
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("operacao", "LOGIN").param("usuarioLogin", u.getLogin()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(1))
                .andExpect(jsonPath("$.content[*].operacao", everyItem(is("LOGIN"))));
    }

    @Test
    void filtraPorPeriodo() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.PASTOR));
        LocalDate hoje = LocalDate.now(java.time.ZoneId.of("America/Recife"));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("desde", hoje.minusDays(1).toString()).param("ate", hoje.toString()))
                .andExpect(status().isOk());
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("desde", hoje.plusDays(10).toString()).param("ate", hoje.plusDays(11).toString()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.page.totalElements").value(0));
    }

    @Test
    void periodoInvertido400() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("desde", "2026-12-10").param("ate", "2026-12-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void periodoMaiorQue366Dias400() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))
                        .param("desde", "2024-01-01").param("ate", "2026-01-01"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void operacaoInexistente400() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token)).param("operacao", "XYZ"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void agenteRecebe403() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/auditoria").header("Authorization", bearer(token))).andExpect(status().isForbidden());
    }

    @Test
    void ninguemAlteraOuExcluiAuditoria() throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.ADMIN));
        mvc.perform(delete("/auditoria/" + UUID.randomUUID()).header("Authorization", bearer(token)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/auditoria").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isForbidden());
    }
}
