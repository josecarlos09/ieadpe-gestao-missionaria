package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

/**
 * Matriz de permissões da Fase 1, rota por rota e perfil por perfil, mais o acesso sem token. É a fonte de
 * docs/MATRIZ-PERMISSOES.md.
 *
 * <p>"Permitido" significa que a segurança deixou a requisição passar (a resposta não é 401 nem 403; pode ser 200,
 * 400 ou 404 conforme o corpo enviado). "Negado" significa 403 para usuário autenticado e 401 sem token.</p>
 */
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class MatrizPermissoesIntegracaoTest extends IntegracaoBase {

    enum Acesso { TODOS, ADMINISTRATIVOS, AGENTE, NINGUEM, PUBLICO }

    record Rota(HttpMethod metodo, String caminho, Acesso acesso) {
        @Override
        public String toString() {
            return metodo + " " + caminho;
        }
    }

    static final String ID = "00000000-0000-0000-0000-000000000000";

    static final List<Rota> ROTAS = List.of(
            new Rota(HttpMethod.POST, "/autenticacao/logout", Acesso.TODOS),
            new Rota(HttpMethod.GET, "/usuarios/me", Acesso.TODOS),
            new Rota(HttpMethod.PUT, "/usuarios/me/senha", Acesso.TODOS),
            new Rota(HttpMethod.GET, "/usuarios", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/usuarios", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/usuarios/" + ID, Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/usuarios/" + ID, Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PATCH, "/usuarios/" + ID + "/status", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/usuarios/" + ID + "/senha", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/auditoria", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.DELETE, "/auditoria/" + ID, Acesso.NINGUEM),
            new Rota(HttpMethod.GET, "/areas", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/areas", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/areas/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/areas/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PATCH, "/areas/" + ID + "/ativo", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/congregacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/congregacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/congregacoes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/congregacoes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PATCH, "/congregacoes/" + ID + "/ativo", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/agentes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/agentes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/agentes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/agentes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PATCH, "/agentes/" + ID + "/situacao", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/agentes/" + ID + "/acesso", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.DELETE, "/agentes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/taloes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/taloes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/taloes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PUT, "/taloes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.DELETE, "/taloes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.PATCH, "/taloes/" + ID + "/ativo", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/taloes/" + ID + "/associacao", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/taloes/" + ID + "/associacao/encerrar", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/taloes/" + ID + "/associacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/taloes/" + ID + "/extrato.pdf", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/me/agente", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/taloes", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/taloes/" + ID + "", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/taloes/" + ID + "/associacoes", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/taloes/" + ID + "/extrato.pdf", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/prestacoes", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/resumo", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/me/entregas", Acesso.AGENTE),
            new Rota(HttpMethod.GET, "/prestacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/prestacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/prestacoes/total", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/prestacoes/" + ID + "", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/prestacoes/" + ID + "/estorno", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/painel", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/relatorios/geral", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/relatorios/geral/arquivo", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/emails", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/emails", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/emails/configuracao", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/emails/" + ID + "/reenvio", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/importacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/importacoes", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/importacoes/modelo/AGENTES", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/importacoes/" + ID, Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/importacoes/" + ID + "/linhas", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/importacoes/" + ID + "/previa", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/importacoes/" + ID + "/confirmacao", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.POST, "/importacoes/" + ID + "/descarte", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/actuator/metrics", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/actuator/prometheus", Acesso.ADMINISTRATIVOS),
            new Rota(HttpMethod.GET, "/autenticacao/recuperacao/disponivel", Acesso.PUBLICO),
            new Rota(HttpMethod.GET, "/actuator/health/liveness", Acesso.PUBLICO));

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    final Map<PerfilUsuario, String> tokens = new EnumMap<>(PerfilUsuario.class);

    @BeforeAll
    void entrarComCadaPerfil() throws Exception {
        for (PerfilUsuario perfil : PerfilUsuario.values()) {
            UsuarioModel u = usuarios.criar(perfil);
            tokens.put(perfil, usuarios.token(mvc, u));
        }
    }

    static Stream<Arguments> casos() {
        List<Arguments> casos = new ArrayList<>();
        for (Rota rota : ROTAS) {
            for (PerfilUsuario perfil : PerfilUsuario.values()) {
                casos.add(Arguments.of(rota, perfil));
            }
            casos.add(Arguments.of(rota, null));
        }
        return casos.stream();
    }

    @ParameterizedTest(name = "{0} como {1}")
    @MethodSource("casos")
    void respeitaAMatriz(Rota rota, PerfilUsuario perfil) throws Exception {
        // Logout encerra a sessão: cada chamada usa um token novo para não afetar as demais.
        String token = perfil == null ? null
                : rota.caminho().equals("/autenticacao/logout") ? novoToken(perfil) : tokens.get(perfil);
        MockHttpServletRequestBuilder req = request(rota.metodo(), rota.caminho())
                .contentType(MediaType.APPLICATION_JSON).content("{}");
        if (token != null) {
            req.header("Authorization", UsuariosTeste.bearer(token));
        }
        int status = mvc.perform(req).andReturn().getResponse().getStatus();

        boolean permitido = switch (rota.acesso()) {
            case PUBLICO -> true;
            case TODOS -> perfil != null;
            case ADMINISTRATIVOS -> perfil != null && perfil.administrativo();
            case AGENTE -> perfil == PerfilUsuario.AGENTE;
            case NINGUEM -> false;
        };
        if (permitido) {
            assertThat(status).as("%s como %s deveria passar pela segurança", rota, perfil).isNotIn(401, 403);
        } else if (perfil == null) {
            assertThat(status).as("%s sem token", rota).isEqualTo(401);
        } else {
            assertThat(status).as("%s como %s deveria ser negado", rota, perfil).isEqualTo(403);
        }
    }

    private String novoToken(PerfilUsuario perfil) throws Exception {
        return usuarios.token(mvc, usuarios.criar(UsuariosTeste.loginUnico("logout-" + UUID.randomUUID().toString()
                .substring(0, 4)), perfil, Api.Missoes.enums.StatusUsuario.ATIVO));
    }
}
