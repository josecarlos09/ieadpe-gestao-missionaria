package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** Áreas e congregações têm o mesmo comportamento: cada teste roda nas duas rotas. */
class CadastroApoioControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    private String admin() throws Exception {
        return usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
    }

    private static String unico(String base) {
        return base + " " + UUID.randomUUID().toString().substring(0, 6);
    }

    /** Área nova (ativa), para as congregações dos testes. */
    private String novaArea(String token) throws Exception {
        String corpo = mvc.perform(post("/areas").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"" + unico("Área") + "\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(corpo, "$.id");
    }

    /** O corpo do cadastro: congregação leva sempre uma área. */
    private String corpo(String rota, String token, String nome) throws Exception {
        return rota.equals("/congregacoes")
                ? "{\"nome\":\"" + nome + "\",\"areaId\":\"" + novaArea(token) + "\"}"
                : "{\"nome\":\"" + nome + "\"}";
    }

    private String criar(String rota, String token, String nome) throws Exception {
        String corpo = mvc.perform(post(rota).header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(corpo(rota, token, nome)))
                .andExpect(status().isCreated())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.ativo").value(true))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(corpo, "$.id");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void criaListaEFiltraPorNomeSemAcento(String rota) throws Exception {
        String token = admin();
        String nome = unico("Região São João");
        criar(rota, token, nome);
        mvc.perform(get(rota).param("nome", "sao joao " + nome.substring(nome.length() - 6))
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].nome").value(nome));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void nomeDuplicadoIgnorandoMaiusculas409(String rota) throws Exception {
        String token = admin();
        String nome = unico("Centro");
        criar(rota, token, nome);
        mvc.perform(post(rota).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(rota, token, "  " + nome.toUpperCase() + " ")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detalhesErro.nome").exists());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void nomeVazio400(String rota) throws Exception {
        String token = admin();
        mvc.perform(post(rota).header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(rota, token, "   ")))
                .andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void atualizarExigeIfMatchEVersaoAtual(String rota) throws Exception {
        String token = admin();
        String id = criar(rota, token, unico("Norte"));
        String novo = unico("Norte Alterado");
        String corpoNovo = corpo(rota, token, novo);
        mvc.perform(put(rota + "/" + id).header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(corpoNovo))
                .andExpect(status().isPreconditionRequired());
        mvc.perform(put(rota + "/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON).content(corpoNovo))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nome").value(novo))
                .andExpect(header().string("ETag", "\"1\""));
        mvc.perform(put(rota + "/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON).content(corpoNovo))
                .andExpect(status().isPreconditionFailed());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void inativarEReativarEFiltrarPorAtivo(String rota) throws Exception {
        String token = admin();
        String nome = unico("Sul");
        String id = criar(rota, token, nome);
        mvc.perform(patch(rota + "/" + id + "/ativo").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.ativo").value(false));
        mvc.perform(get(rota).param("nome", nome).param("ativo", "true").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(0));
        mvc.perform(patch(rota + "/" + id + "/ativo").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.ativo").value(true));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void agenteRecebe403(String rota) throws Exception {
        String token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get(rota).header("Authorization", bearer(token))).andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/areas", "/congregacoes"})
    void inexistente404(String rota) throws Exception {
        mvc.perform(get(rota + "/" + UUID.randomUUID()).header("Authorization", bearer(admin())))
                .andExpect(status().isNotFound());
    }
}
