package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class UsuarioControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    UsuarioRepository repositorio;

    @Autowired
    JdbcTemplate jdbc;

    private String tokenDe(PerfilUsuario perfil) throws Exception {
        return usuarios.token(mvc, usuarios.criar(perfil));
    }

    private String corpoUsuario(String login, PerfilUsuario perfil, String senha) {
        return "{\"login\":\"" + login + "\",\"nome\":\"Maria da Silva\",\"email\":\"maria@exemplo.org\","
                + "\"perfil\":\"" + perfil + "\"" + (senha == null ? "" : ",\"senha\":\"" + senha + "\"") + "}";
    }

    @ParameterizedTest
    @EnumSource(value = PerfilUsuario.class, names = {"ADMIN", "PASTOR", "COORDENACAO", "FINANCEIRO"})
    void perfisAdministrativosGerenciamUsuarios(PerfilUsuario perfil) throws Exception {
        String token = tokenDe(perfil);
        String login = UsuariosTeste.loginUnico("novo");
        String corpo = mvc.perform(post("/usuarios").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(login, PerfilUsuario.AGENTE, "Inicial123")))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/usuarios/")))
                .andExpect(header().exists("ETag"))
                .andExpect(jsonPath("$.perfil").value("AGENTE"))
                .andExpect(jsonPath("$.status").value("ATIVO"))
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(corpo, "$.id");

        mvc.perform(get("/usuarios/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(header().string("ETag", "\"0\""));

        mvc.perform(put("/usuarios/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(login, PerfilUsuario.COORDENACAO, null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.perfil").value("COORDENACAO"));

        mvc.perform(patch("/usuarios/" + id + "/status").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("INATIVO"));

        mvc.perform(put("/usuarios/" + id + "/senha").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"novaSenha\":\"Redefinida123\"}"))
                .andExpect(status().isNoContent());

        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE registro_id = ? AND operacao IN "
                + "('USUARIO_CRIADO','USUARIO_ALTERADO','USUARIO_INATIVADO','SENHA_REDEFINIDA')", Integer.class, id))
                .isEqualTo(4);
    }

    @Test
    void agenteRecebe403EmUsuarios() throws Exception {
        String token = tokenDe(PerfilUsuario.AGENTE);
        mvc.perform(get("/usuarios").header("Authorization", bearer(token))).andExpect(status().isForbidden());
        mvc.perform(post("/usuarios").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(UsuariosTeste.loginUnico("x"), PerfilUsuario.ADMIN, "Inicial123")))
                .andExpect(status().isForbidden());
    }

    @Test
    void loginDuplicadoIgnorandoCaixa409() throws Exception {
        UsuarioModel existente = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(post("/usuarios").header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(existente.getLogin().toUpperCase(), PerfilUsuario.AGENTE, "Inicial123")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detalhesErro.login").value("Já existe um usuário com este login."));
    }

    @Test
    void cadastroSemSenhaOuComSenhaFraca400() throws Exception {
        String token = tokenDe(PerfilUsuario.ADMIN);
        mvc.perform(post("/usuarios").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(UsuariosTeste.loginUnico("s"), PerfilUsuario.AGENTE, null)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detalhesErro.senha").exists());
        mvc.perform(post("/usuarios").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(UsuariosTeste.loginUnico("s"), PerfilUsuario.AGENTE, "fraca")))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detalhesErro.senha").exists());
    }

    @Test
    void naoAlteraProprioPerfil403() throws Exception {
        UsuarioModel eu = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, eu);
        mvc.perform(put("/usuarios/" + eu.getUsuarioId()).header("Authorization", bearer(token))
                        .header("If-Match", "\"" + eu.getVersao() + "\"").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(eu.getLogin(), PerfilUsuario.ADMIN, null)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.mensagemErro").value("Você não pode alterar o próprio perfil ou situação."));
    }

    @Test
    void naoInativaProprioUsuario403() throws Exception {
        UsuarioModel eu = usuarios.criar(PerfilUsuario.FINANCEIRO);
        String token = usuarios.token(mvc, eu);
        mvc.perform(patch("/usuarios/" + eu.getUsuarioId() + "/status").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void naoRedefineAPropriaSenhaPorEstaRota() throws Exception {
        UsuarioModel eu = usuarios.criar(PerfilUsuario.PASTOR);
        String token = usuarios.token(mvc, eu);
        mvc.perform(put("/usuarios/" + eu.getUsuarioId() + "/senha").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"novaSenha\":\"Outra12345\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void alterarPerfilDerrubaSessaoDoAlterado() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        String tokenAlvo = usuarios.token(mvc, alvo);
        mvc.perform(put("/usuarios/" + alvo.getUsuarioId()).header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .header("If-Match", "\"" + alvo.getVersao() + "\"").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(alvo.getLogin(), PerfilUsuario.FINANCEIRO, null)))
                .andExpect(status().isOk());
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(tokenAlvo))).andExpect(status().isUnauthorized());
    }

    @Test
    void alterarSoONomeNaoDerrubaSessao() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        String tokenAlvo = usuarios.token(mvc, alvo);
        mvc.perform(put("/usuarios/" + alvo.getUsuarioId()).header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .header("If-Match", "\"" + alvo.getVersao() + "\"").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(alvo.getLogin(), PerfilUsuario.AGENTE, null)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nome").value("Maria da Silva"));
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(tokenAlvo))).andExpect(status().isOk());
    }

    @Test
    void inativarDerrubaSessao() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.COORDENACAO);
        String tokenAlvo = usuarios.token(mvc, alvo);
        mvc.perform(patch("/usuarios/" + alvo.getUsuarioId() + "/status")
                        .header("Authorization", bearer(tokenDe(PerfilUsuario.PASTOR)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}"))
                .andExpect(status().isOk());
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(tokenAlvo))).andExpect(status().isUnauthorized());
    }

    @Test
    void naoRebaixaOUltimoAdminAtivo() throws Exception {
        String token = tokenDe(PerfilUsuario.COORDENACAO);
        UsuarioModel admin = usuarios.criar(PerfilUsuario.ADMIN);
        // Deixa somente este ADMIN ativo (os demais ADMIN criados por outros testes são inativados aqui).
        jdbc.update("UPDATE tb_usuario SET status = 'INATIVO' WHERE perfil = 'ADMIN' AND usuario_id <> ?",
                admin.getUsuarioId());
        mvc.perform(patch("/usuarios/" + admin.getUsuarioId() + "/status").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"INATIVO\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagemErro").value("O sistema precisa de pelo menos um ADMIN ativo."));
        mvc.perform(put("/usuarios/" + admin.getUsuarioId()).header("Authorization", bearer(token))
                        .header("If-Match", "\"" + admin.getVersao() + "\"").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(admin.getLogin(), PerfilUsuario.PASTOR, null)))
                .andExpect(status().isConflict());
    }

    @Test
    void filtroPorPerfilEStatusPaginado() throws Exception {
        String prefixo = "pag" + UUID.randomUUID().toString().substring(0, 6);
        for (int i = 0; i < 12; i++) {
            usuarios.criar(prefixo + "-" + i, PerfilUsuario.FINANCEIRO, StatusUsuario.ATIVO);
        }
        usuarios.criar(prefixo + "-inativo", PerfilUsuario.FINANCEIRO, StatusUsuario.INATIVO);
        mvc.perform(get("/usuarios").header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .param("login", prefixo).param("perfil", "FINANCEIRO").param("status", "ATIVO"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(10))
                .andExpect(jsonPath("$.page.totalElements").value(12));
    }

    @Test
    void filtroComPerfilInexistente400() throws Exception {
        mvc.perform(get("/usuarios").header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .param("perfil", "GERENTE"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void versaoDesatualizada412() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(put("/usuarios/" + alvo.getUsuarioId()).header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .header("If-Match", "\"99\"").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(alvo.getLogin(), PerfilUsuario.AGENTE, null)))
                .andExpect(status().isPreconditionFailed());
    }

    @Test
    void alteracaoSemIfMatch428() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(put("/usuarios/" + alvo.getUsuarioId()).header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(corpoUsuario(alvo.getLogin(), PerfilUsuario.AGENTE, null)))
                .andExpect(status().isPreconditionRequired());
    }

    @Test
    void respostaNuncaContemSenha() throws Exception {
        String token = tokenDe(PerfilUsuario.ADMIN);
        mvc.perform(get("/usuarios").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("senha"))))
                .andExpect(content().string(not(containsString("versaoCredencial"))));
    }

    @Test
    void ordenarPorSenhaRecusado() throws Exception {
        mvc.perform(get("/usuarios").header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .param("sort", "senha,asc"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void auditoriaDaAlteracaoNaoGuardaSenha() throws Exception {
        UsuarioModel alvo = usuarios.criar(PerfilUsuario.AGENTE);
        mvc.perform(put("/usuarios/" + alvo.getUsuarioId() + "/senha")
                        .header("Authorization", bearer(tokenDe(PerfilUsuario.ADMIN)))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"novaSenha\":\"Redefinida123\"}"))
                .andExpect(status().isNoContent());
        Integer comSenha = jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE registro_id = ? AND "
                + "(coalesce(antes::text,'') ILIKE '%senha%' OR coalesce(depois::text,'') ILIKE '%senha%')",
                Integer.class, alvo.getUsuarioId().toString());
        assertThat(comSenha).isZero();
    }
}
