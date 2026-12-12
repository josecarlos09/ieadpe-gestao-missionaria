package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Date;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.SENHA_PADRAO;
import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.blankOrNullString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AutenticacaoControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    JdbcTemplate jdbc;

    private String corpoLogin(String login, String senha) {
        return "{\"login\":\"" + login + "\",\"senha\":\"" + senha + "\"}";
    }

    @Test
    void loginValido() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoLogin(u.getLogin(), SENHA_PADRAO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").value(not(blankOrNullString())))
                .andExpect(jsonPath("$.tipo").value("Bearer"))
                .andExpect(jsonPath("$.expiraEmSegundos").value(43200))
                .andExpect(jsonPath("$.usuario.perfil").value("COORDENACAO"))
                .andExpect(jsonPath("$.usuario.senha").doesNotExist());
        assertThat(contarAuditoria(u.getLogin(), "LOGIN")).isEqualTo(1);
    }

    @Test
    void senhaInvalida() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.ADMIN);
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoLogin(u.getLogin(), "Errada999")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagemErro").value("Login ou senha inválidos."));
        assertThat(contarAuditoria(u.getLogin(), "LOGIN_FALHA")).isEqualTo(1);
    }

    @Test
    void usuarioInexistenteRecebeAMesmaMensagem() throws Exception {
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoLogin("nao-existe-" + UUID.randomUUID(), "Qualquer123")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagemErro").value("Login ou senha inválidos."));
    }

    @Test
    void usuarioInativo() throws Exception {
        UsuarioModel u = usuarios.criar(UsuariosTeste.loginUnico("inativo"), PerfilUsuario.AGENTE, StatusUsuario.INATIVO);
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoLogin(u.getLogin(), SENHA_PADRAO)))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensagemErro").value("Usuário inativo. Procure a coordenação."));
    }

    @Test
    void loginComCaixaEEspacos() throws Exception {
        UsuarioModel u = usuarios.criar(UsuariosTeste.loginUnico("Maria.Silva"), PerfilUsuario.PASTOR, StatusUsuario.ATIVO);
        mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content(corpoLogin("  " + u.getLogin().toUpperCase() + " ", SENHA_PADRAO)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usuario.id").value(u.getUsuarioId().toString()));
    }

    @Test
    void meusDados() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        String token = usuarios.token(mvc, u);
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.login").value(u.getLogin()))
                .andExpect(jsonPath("$.perfil").value("AGENTE"))
                .andExpect(jsonPath("$.senha").doesNotExist());
    }

    @Test
    void semTokenRecebe401() throws Exception {
        mvc.perform(get("/usuarios/me")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.codigoErro").value(401));
    }

    @Test
    void logoutInvalidaToken() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, u);
        String outraSessao = usuarios.token(mvc, u);
        mvc.perform(post("/autenticacao/logout").header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(token)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(outraSessao)))
                .andExpect(status().isOk());
        assertThat(contarAuditoria(u.getLogin(), "LOGOUT")).isEqualTo(1);
    }

    @Test
    void trocaDeSenhaDerrubaSessoes() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, u);
        mvc.perform(put("/usuarios/me/senha").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senhaAtual\":\"" + SENHA_PADRAO + "\",\"novaSenha\":\"NovaSenha456\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(token)))
                .andExpect(status().isUnauthorized());
        usuarios.token(mvc, u.getLogin(), "NovaSenha456");
        assertThat(contarAuditoria(u.getLogin(), "SENHA_ALTERADA")).isEqualTo(1);
    }

    @Test
    void trocaDeSenhaComSenhaAtualErrada() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        String token = usuarios.token(mvc, u);
        mvc.perform(put("/usuarios/me/senha").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senhaAtual\":\"Errada999\",\"novaSenha\":\"NovaSenha456\"}"))
                .andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.mensagemErro").value("A senha atual não confere."));
    }

    @Test
    void senhaFracaRecusada() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        String token = usuarios.token(mvc, u);
        mvc.perform(put("/usuarios/me/senha").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"senhaAtual\":\"" + SENHA_PADRAO + "\",\"novaSenha\":\"abc\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalhesErro.novaSenha")
                        .value("A senha deve ter pelo menos 8 caracteres, com letras e números."));
    }

    @Test
    void sessaoExpirada() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.ADMIN);
        long agora = System.currentTimeMillis();
        String expirado = Jwts.builder()
                .subject(u.getUsuarioId().toString())
                .claim("ver", u.getVersaoCredencial())
                .id(UUID.randomUUID().toString())
                .issuedAt(new Date(agora - 13 * 3_600_000L))
                .expiration(new Date(agora - 3_600_000L))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(JWT_SECRET_TESTE)))
                .compact();
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(expirado)))
                .andExpect(status().isUnauthorized());
    }

    private int contarAuditoria(String login, String operacao) {
        Integer n = jdbc.queryForObject("SELECT count(*) FROM tb_auditoria WHERE lower(usuario_login) = lower(?) "
                + "AND operacao = ?", Integer.class, login, operacao);
        return n == null ? 0 : n;
    }
}
