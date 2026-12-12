package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.Arrays;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Recuperação de senha por e-mail: link de uso único, 30 minutos, resposta igual para usuário inexistente. */
class RecuperacaoSenhaTest extends IntegracaoBase {

    private static final Pattern TOKEN = Pattern.compile("token=([A-Za-z0-9_-]{20,})");

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    UsuarioRepository repositorio;

    @Autowired
    JdbcTemplate jdbc;

    private UsuarioModel comEmail() {
        UsuarioModel u = usuarios.criar(PerfilUsuario.COORDENACAO);
        u.setEmail("rec-" + UUID.randomUUID().toString().substring(0, 8) + "@igreja.test");
        return repositorio.saveAndFlush(u);
    }

    private ResultActions pedir(String identificador) throws Exception {
        return mvc.perform(post("/autenticacao/recuperacao").contentType(MediaType.APPLICATION_JSON)
                .content("{\"identificador\":\"" + identificador + "\"}"));
    }

    private ResultActions redefinir(String token, String senha) throws Exception {
        return mvc.perform(post("/autenticacao/recuperacao/redefinir").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + token + "\",\"novaSenha\":\"" + senha + "\"}"));
    }

    private String tokenEnviadoPara(String email) throws Exception {
        for (int i = 0; i < 50; i++) {
            for (MimeMessage m : SMTP.getReceivedMessages()) {
                if (Arrays.stream(m.getAllRecipients()).anyMatch(a -> a.toString().equals(email))) {
                    Matcher t = TOKEN.matcher(m.getContent().toString());
                    assertThat(t.find()).isTrue();
                    return t.group(1);
                }
            }
            Thread.sleep(100);
        }
        return null;
    }

    @Test
    void fluxoCompletoComLinkDeUsoUnico() throws Exception {
        UsuarioModel u = comEmail();
        pedir(u.getLogin()).andExpect(status().isAccepted());
        String token = tokenEnviadoPara(u.getEmail());
        assertThat(token).isNotNull();
        redefinir(token, "NovaSenha2026x").andExpect(status().isNoContent());
        usuarios.token(mvc, u.getLogin(), "NovaSenha2026x");
        redefinir(token, "OutraSenha2026x").andExpect(status().isUnprocessableEntity());
    }

    @Test
    void pedidoPeloEmailTambemFunciona() throws Exception {
        UsuarioModel u = comEmail();
        pedir(u.getEmail().toUpperCase()).andExpect(status().isAccepted());
        assertThat(tokenEnviadoPara(u.getEmail())).isNotNull();
    }

    @Test
    void usuarioInexistenteRecebeAMesmaResposta() throws Exception {
        pedir("ninguem-" + UUID.randomUUID()).andExpect(status().isAccepted());
    }

    @Test
    void linkExpiradoOuInventadoE422() throws Exception {
        UsuarioModel u = comEmail();
        pedir(u.getLogin()).andExpect(status().isAccepted());
        String token = tokenEnviadoPara(u.getEmail());
        jdbc.update("UPDATE tb_token_recuperacao SET expira_em = expira_em - interval '31 minutes' "
                + "WHERE usuario_id = ?", u.getUsuarioId());
        redefinir(token, "NovaSenha2026x").andExpect(status().isUnprocessableEntity());
        redefinir("inventado-inventado-inventado", "NovaSenha2026x").andExpect(status().isUnprocessableEntity());
        Integer hashes = jdbc.queryForObject("SELECT count(*) FROM tb_token_recuperacao WHERE token_hash = ?",
                Integer.class, token);
        assertThat(hashes).as("o token não é guardado em texto").isZero();
    }

    @Test
    void informaSeARecuperacaoEstaDisponivel() throws Exception {
        mvc.perform(get("/autenticacao/recuperacao/disponivel"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.habilitado").value(true));
    }

    @Test
    void mesmaOrigemTemLimiteDePedidosPorHora() throws Exception {
        // Sem limite por origem, um script trocando de login dispararia e-mails em massa (cota do SMTP).
        String origem = "10.9." + (int) (Math.random() * 200) + "." + (int) (Math.random() * 200);
        for (int i = 0; i < 10; i++) {
            pedirDe(origem, "ninguem-" + UUID.randomUUID()).andExpect(status().isAccepted());
        }
        UsuarioModel u = comEmail();
        pedirDe(origem, u.getLogin()).andExpect(status().isAccepted());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_token_recuperacao WHERE usuario_id = ?",
                Integer.class, u.getUsuarioId())).isZero();

        pedirDe("10.8.0." + (int) (Math.random() * 200), u.getLogin()).andExpect(status().isAccepted());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM tb_token_recuperacao WHERE usuario_id = ?",
                Integer.class, u.getUsuarioId())).isEqualTo(1);
    }

    private ResultActions pedirDe(String ip, String identificador) throws Exception {
        return mvc.perform(post("/autenticacao/recuperacao").contentType(MediaType.APPLICATION_JSON)
                .with(r -> { r.setRemoteAddr(ip); return r; })
                .content("{\"identificador\":\"" + identificador + "\"}"));
    }
}
