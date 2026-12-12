package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AreaModel;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.repositorys.AreaRepository;
import Api.Missoes.repositorys.CongregacaoRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AgenteControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    AreaRepository areas;

    @Autowired
    CongregacaoRepository congregacoes;

    @Autowired
    JdbcTemplate jdbc;

    String token;
    UUID area;
    UUID congregacao;
    String sufixo;

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
        sufixo = UUID.randomUUID().toString().substring(0, 6);
        AreaModel a = new AreaModel();
        a.setNome("Área " + sufixo);
        area = areas.saveAndFlush(a).getId();
        CongregacaoModel c = new CongregacaoModel();
        c.setNome("Congregação " + sufixo);
        c.setArea(areas.getReferenceById(area));
        congregacao = congregacoes.saveAndFlush(c).getId();
    }

    private String corpo(String nome, String cpf, String acesso) {
        return "{\"nome\":\"" + nome + "\",\"telefone\":\"81999990000\",\"email\":\"agente@exemplo.org\","
                + (cpf == null ? "" : "\"cpf\":\"" + cpf + "\",")
                + "\"congregacaoId\":\"" + congregacao + "\",\"areaId\":\"" + area + "\""
                + (acesso == null ? "" : ",\"acesso\":" + acesso) + "}";
    }

    private String criar(String corpo) throws Exception {
        String resposta = mvc.perform(post("/agentes").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(corpo))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(resposta, "$.id");
    }

    private String nomeUnico(String nome) {
        return nome + " " + sufixo;
    }

    @Test
    void criaAgenteSemTalaoESemAcesso() throws Exception {
        String id = criar(corpo(nomeUnico("José Ferreira"), null, null));
        mvc.perform(get("/agentes/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(header().string("ETag", "\"0\""))
                .andExpect(jsonPath("$.situacao").value("ATIVO"))
                .andExpect(jsonPath("$.area.id").value(area.toString()))
                .andExpect(jsonPath("$.congregacao.nome").value("Congregação " + sufixo))
                .andExpect(jsonPath("$.usuarioLogin").doesNotExist())
                .andExpect(jsonPath("$.quantidadeTaloesComAgente").value(0))
                .andExpect(jsonPath("$.dataCadastro").exists());
    }

    @Test
    void criaAgenteComAcessoGeraUsuarioAgente() throws Exception {
        String login = UsuariosTeste.loginUnico("ag");
        String id = criar(corpo(nomeUnico("Maria Lima"), null,
                "{\"login\":\"" + login + "\",\"senha\":\"Inicial123\"}"));
        assertThat(jdbc.queryForObject("SELECT u.perfil FROM tb_agente a JOIN tb_usuario u USING (usuario_id) "
                + "WHERE a.agente_id = ?::uuid", String.class, id)).isEqualTo("AGENTE");
        usuarios.token(mvc, login, "Inicial123");
    }

    @Test
    void acessoCriadoDepoisDoCadastro() throws Exception {
        String id = criar(corpo(nomeUnico("Pedro Alves"), null, null));
        String login = UsuariosTeste.loginUnico("ag");
        mvc.perform(post("/agentes/" + id + "/acesso").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"login\":\"" + login + "\",\"senha\":\"Inicial123\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.usuarioLogin").value(login));
        mvc.perform(post("/agentes/" + id + "/acesso").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"login\":\"" + login + "x\",\"senha\":\"Inicial123\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void loginDeAcessoRepetido409() throws Exception {
        String login = UsuariosTeste.loginUnico("ag");
        criar(corpo(nomeUnico("Ana"), null, "{\"login\":\"" + login + "\",\"senha\":\"Inicial123\"}"));
        mvc.perform(post("/agentes").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(nomeUnico("Bia"), null, "{\"login\":\"" + login + "\",\"senha\":\"Inicial123\"}")))
                .andExpect(status().isConflict());
    }

    @Test
    void cpfInvalido400() throws Exception {
        mvc.perform(post("/agentes").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(nomeUnico("Caio"), "12345678900", null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalhesErro.cpf").exists());
    }

    @Test
    void cpfComMascaraAceitoEDuplicado409() throws Exception {
        String cpf = gerarCpf();
        String formatado = cpf.substring(0, 3) + "." + cpf.substring(3, 6) + "." + cpf.substring(6, 9) + "-"
                + cpf.substring(9);
        String id = criar(corpo(nomeUnico("Davi"), formatado, null));
        mvc.perform(get("/agentes/" + id).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.cpf").value(cpf));
        mvc.perform(post("/agentes").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(nomeUnico("Eva"), cpf, null)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.detalhesErro.cpf").exists());
    }

    @Test
    void congregacaoInativaRecusada422() throws Exception {
        jdbc.update("UPDATE tb_congregacao SET ativo = false WHERE congregacao_id = ?", congregacao);
        mvc.perform(post("/agentes").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content(corpo(nomeUnico("Fábio"), null, null)))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void buscaSemAcento() throws Exception {
        criar(corpo("João Batista " + sufixo, null, null));
        mvc.perform(get("/agentes").param("nome", "joao " + sufixo).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].nome").value("João Batista " + sufixo));
    }

    @Test
    void buscaIgnoraMaiusculasEspacosEAcentoDigitado() throws Exception {
        criar(corpo("Joao Batista " + sufixo, null, null));
        mvc.perform(get("/agentes").param("nome", "  JOÃO   batista  " + sufixo + " ").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].nome").value("Joao Batista " + sufixo));
    }

    @Test
    void buscaSemResultadoDevolvePaginaVazia() throws Exception {
        mvc.perform(get("/agentes").param("nome", "ninguem-com-esse-nome " + sufixo).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0));
    }

    @Test
    void filtrosCombinadosAreaCongregacaoSituacao() throws Exception {
        criar(corpo(nomeUnico("Gabriel"), null, null));
        String inativo = criar(corpo(nomeUnico("Helena"), null, null));
        mvc.perform(patch("/agentes/" + inativo + "/situacao").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"INATIVO\"}")).andExpect(status().isOk());
        mvc.perform(get("/agentes").param("areaId", area.toString()).param("congregacaoId", congregacao.toString())
                        .param("situacao", "ATIVO").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].nome").value(nomeUnico("Gabriel")));
        mvc.perform(get("/agentes").param("areaId", area.toString()).param("comTalao", "false")
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(2));
    }

    @Test
    void atualizarComIfMatch() throws Exception {
        String id = criar(corpo(nomeUnico("Igor"), null, null));
        mvc.perform(put("/agentes/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON).content(corpo(nomeUnico("Igor Souza"), null, null)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.nome").value(nomeUnico("Igor Souza")));
        mvc.perform(put("/agentes/" + id).header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(corpo(nomeUnico("Igor"), null, null)))
                .andExpect(status().isPreconditionRequired());
    }

    /** Editar o cadastro não mexe nos talões: o agente continua com todos (1 → N) e o histórico fica. */
    @Test
    void editarPreservaTodosOsTaloesDoAgente() throws Exception {
        String id = criar(corpo(nomeUnico("Levi"), null, null));
        for (int i = 1; i <= 3; i++)
            jdbc.update("INSERT INTO tb_talao (numero, valor_face, situacao, agente_atual_id, criado_em, atualizado_em) "
                    + "VALUES (?, 10, 'COM_AGENTE', ?::uuid, now(), now())", "L" + i + sufixo, id);
        mvc.perform(get("/agentes/" + id).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.quantidadeTaloesComAgente").value(3));
        mvc.perform(put("/agentes/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON).content(corpo(nomeUnico("Levi Andrade"), null, null)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantidadeTaloesComAgente").value(3));
        Integer comAgente = jdbc.queryForObject(
                "SELECT count(*) FROM tb_talao WHERE agente_atual_id = ?::uuid", Integer.class, id);
        org.assertj.core.api.Assertions.assertThat(comAgente).isEqualTo(3);
    }

    @Test
    void inativarAgenteComTalaoAbertoRecusa() throws Exception {
        String id = criar(corpo(nomeUnico("Júlia"), null, null));
        jdbc.update("INSERT INTO tb_talao (numero, valor_face, situacao, agente_atual_id, criado_em, atualizado_em) "
                + "VALUES (?, 10, 'COM_AGENTE', ?::uuid, now(), now())", "T" + sufixo, id);
        mvc.perform(patch("/agentes/" + id + "/situacao").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"INATIVO\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void inativarDerrubaSessaoDoAgente() throws Exception {
        String login = UsuariosTeste.loginUnico("ag");
        String id = criar(corpo(nomeUnico("Karla"), null, "{\"login\":\"" + login + "\",\"senha\":\"Inicial123\"}"));
        String tokenAgente = usuarios.token(mvc, login, "Inicial123");
        mvc.perform(patch("/agentes/" + id + "/situacao").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"INATIVO\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("INATIVO"));
        mvc.perform(get("/usuarios/me").header("Authorization", bearer(tokenAgente)))
                .andExpect(status().isUnauthorized());
        mvc.perform(patch("/agentes/" + id + "/situacao").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"situacao\":\"ATIVO\"}"))
                .andExpect(status().isOk());
        usuarios.token(mvc, login, "Inicial123");
    }

    @Test
    void excluirSemHistorico204() throws Exception {
        String id = criar(corpo(nomeUnico("Lucas"), null, null));
        mvc.perform(delete("/agentes/" + id).header("Authorization", bearer(token))).andExpect(status().isNoContent());
        mvc.perform(get("/agentes/" + id).header("Authorization", bearer(token))).andExpect(status().isNotFound());
    }

    @Test
    void excluirComHistorico409() throws Exception {
        String id = criar(corpo(nomeUnico("Marta"), null, null));
        UUID talao = jdbc.queryForObject("INSERT INTO tb_talao (numero, valor_face, situacao, criado_em, atualizado_em) "
                + "VALUES (?, 20, 'DISPONIVEL', now(), now()) RETURNING talao_id", UUID.class, "H" + sufixo);
        jdbc.update("INSERT INTO tb_associacao_talao (talao_id, agente_id, inicio, fim, motivo_fim) "
                + "VALUES (?, ?::uuid, now() - interval '1 day', now(), 'DEVOLUCAO')", talao, id);
        mvc.perform(delete("/agentes/" + id).header("Authorization", bearer(token))).andExpect(status().isConflict());
    }

    @Test
    void agenteRecebe403() throws Exception {
        String t = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/agentes").header("Authorization", bearer(t))).andExpect(status().isForbidden());
    }

    /** CPF válido e aleatório (evita colisão entre execuções). */
    static String gerarCpf() {
        java.util.Random r = new java.util.Random();
        int[] d = new int[11];
        for (int i = 0; i < 9; i++) {
            d[i] = r.nextInt(10);
        }
        for (int k = 9; k < 11; k++) {
            int soma = 0;
            for (int i = 0; i < k; i++) {
                soma += d[i] * (k + 1 - i);
            }
            int resto = (soma * 10) % 11;
            d[k] = resto == 10 ? 0 : resto;
        }
        StringBuilder sb = new StringBuilder();
        for (int v : d) {
            sb.append(v);
        }
        return sb.toString();
    }
}
