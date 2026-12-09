package Api.Missoes.suporte;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import com.jayway.jsonpath.JsonPath;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Cria usuários reais no banco de teste e obtém tokens pelo endpoint de login, como o frontend faz. Os logins
 * recebem um sufixo aleatório para que testes não interfiram entre si.
 */
@Component
public class UsuariosTeste {

    public static final String SENHA_PADRAO = "Senha123";

    private final UsuarioRepository repositorio;
    private final PasswordEncoder encoder;

    public UsuariosTeste(UsuarioRepository repositorio, PasswordEncoder encoder) {
        this.repositorio = repositorio;
        this.encoder = encoder;
    }

    public static String loginUnico(String prefixo) {
        return prefixo + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    public UsuarioModel criar(String login, PerfilUsuario perfil, StatusUsuario status) {
        UsuarioModel u = new UsuarioModel();
        u.setLogin(login);
        u.setNome("Teste " + login);
        u.setSenha(encoder.encode(SENHA_PADRAO));
        u.setPerfil(perfil);
        u.setStatus(status);
        return repositorio.saveAndFlush(u);
    }

    public UsuarioModel criar(PerfilUsuario perfil) {
        return criar(loginUnico(perfil.name().toLowerCase()), perfil, StatusUsuario.ATIVO);
    }

    public String token(MockMvc mvc, String login, String senha) throws Exception {
        String corpo = mvc.perform(post("/autenticacao/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"login\":\"" + login + "\",\"senha\":\"" + senha + "\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(corpo, "$.token");
    }

    public String token(MockMvc mvc, UsuarioModel usuario) throws Exception {
        return token(mvc, usuario.getLogin(), SENHA_PADRAO);
    }

    public static String bearer(String token) {
        return "Bearer " + token;
    }
}
