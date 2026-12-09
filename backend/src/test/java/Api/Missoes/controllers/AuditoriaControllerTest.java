package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AuditoriaControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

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
                .andExpect(jsonPath("$.content[0].antes").exists())
                .andExpect(jsonPath("$.content[0].depois").exists());
    }

    @Test
    void filtraPorOperacaoEUsuario() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.FINANCEIRO);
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
