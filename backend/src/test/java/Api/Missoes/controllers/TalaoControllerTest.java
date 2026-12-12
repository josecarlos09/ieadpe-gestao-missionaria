package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class TalaoControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    String token;
    String numero;

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
        numero = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private String criar(String numero, int valor) throws Exception {
        String r = postar("/taloes", "{\"numero\":\"" + numero + "\",\"valorFace\":" + valor + "}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(r, "$.id");
    }

    private ResultActions associar(String talao, UUID agente) throws Exception {
        return postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + agente + "\"}");
    }

    @Test
    void criaTalaoDisponivel() throws Exception {
        String id = criar(numero, 50);
        mvc.perform(get("/taloes/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.numero").value(numero))
                .andExpect(jsonPath("$.valorFace").value(50.0))
                .andExpect(jsonPath("$.situacao").value("DISPONIVEL"))
                .andExpect(jsonPath("$.agenteAtual").doesNotExist());
    }

    @Test
    void numeroRepetidoMesmoValorRecusa() throws Exception {
        criar(numero, 10);
        postar("/taloes", "{\"numero\":\" " + numero + " \",\"valorFace\":10}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.detalhesErro.numero").exists());
    }

    @Test
    void mesmoNumeroValorDiferenteAceito() throws Exception {
        criar(numero, 10);
        criar(numero, 20);
    }

    @Test
    void valorFaceInvalido400() throws Exception {
        postar("/taloes", "{\"numero\":\"" + numero + "\",\"valorFace\":5}")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.detalhesErro.valorFace").exists());
    }

    @Test
    void associarDevolverFinalizar() throws Exception {
        String id = criar(numero, 2);
        var agente = cadastros.agente("Rute");
        associar(id, agente.getAgenteId()).andExpect(status().isOk())
                .andExpect(jsonPath("$.situacao").value("COM_AGENTE"))
                .andExpect(jsonPath("$.agenteAtual.id").value(agente.getAgenteId().toString()));
        postar("/taloes/" + id + "/associacao/encerrar", "{\"motivo\":\"DEVOLUCAO\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("DISPONIVEL"));
        associar(id, agente.getAgenteId()).andExpect(status().isOk());
        postar("/taloes/" + id + "/associacao/encerrar", "{\"motivo\":\"FINALIZACAO\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("FINALIZADO"));
        mvc.perform(get("/taloes/" + id + "/associacoes").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].motivoFim").value("FINALIZACAO"))
                .andExpect(jsonPath("$[1].motivoFim").value("DEVOLUCAO"));
    }

    @Test
    void transferirEncerraAnteriorComMotivo() throws Exception {
        String id = criar(numero, 20);
        var ana = cadastros.agente("Ana");
        var bia = cadastros.agente("Bia");
        associar(id, ana.getAgenteId()).andExpect(status().isOk());
        associar(id, bia.getAgenteId()).andExpect(status().isConflict());
        postar("/taloes/" + id + "/associacao", "{\"agenteId\":\"" + bia.getAgenteId() + "\",\"transferir\":true}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.agenteAtual.id").value(bia.getAgenteId().toString()));
        mvc.perform(get("/taloes/" + id + "/associacoes").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$[0].agente.id").value(bia.getAgenteId().toString()))
                .andExpect(jsonPath("$[0].fim").doesNotExist())
                .andExpect(jsonPath("$[1].agente.id").value(ana.getAgenteId().toString()))
                .andExpect(jsonPath("$[1].motivoFim").value("TRANSFERENCIA"));
    }

    @Test
    void associarAoMesmoAgente409() throws Exception {
        String id = criar(numero, 20);
        var ana = cadastros.agente("Ana");
        associar(id, ana.getAgenteId()).andExpect(status().isOk());
        associar(id, ana.getAgenteId()).andExpect(status().isConflict());
    }

    @Test
    void associarAgenteInativo422() throws Exception {
        String id = criar(numero, 100);
        associar(id, cadastros.inativo("Caio").getAgenteId()).andExpect(status().isUnprocessableEntity());
    }

    @Test
    void transicaoInvalida409() throws Exception {
        String id = criar(numero, 10);
        var agente = cadastros.agente("Davi");
        postar("/taloes/" + id + "/associacao/encerrar", "{\"motivo\":\"DEVOLUCAO\"}").andExpect(status().isConflict());
        associar(id, agente.getAgenteId());
        postar("/taloes/" + id + "/associacao/encerrar", "{\"motivo\":\"FINALIZACAO\"}").andExpect(status().isOk());
        associar(id, agente.getAgenteId()).andExpect(status().isConflict());
    }

    @Test
    void inativarSoQuandoDisponivel() throws Exception {
        String id = criar(numero, 10);
        mvc.perform(patch("/taloes/" + id + "/ativo").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("INATIVO"));
        associar(id, cadastros.agente("Eva").getAgenteId()).andExpect(status().isConflict());
        mvc.perform(patch("/taloes/" + id + "/ativo").header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ativo\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.situacao").value("DISPONIVEL"));
    }

    @Test
    void excluirSemHistorico204EComHistorico409() throws Exception {
        String livre = criar(numero, 10);
        mvc.perform(delete("/taloes/" + livre).header("Authorization", bearer(token))).andExpect(status().isNoContent());
        String usado = criar(numero + "B", 10);
        associar(usado, cadastros.agente("Fábio").getAgenteId());
        mvc.perform(delete("/taloes/" + usado).header("Authorization", bearer(token))).andExpect(status().isConflict());
    }

    @Test
    void atualizarNumeroComIfMatch() throws Exception {
        String id = criar(numero, 10);
        mvc.perform(put("/taloes/" + id).header("Authorization", bearer(token)).header("If-Match", "\"0\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"numero\":\"" + numero + "X\",\"valorFace\":10,\"observacoes\":\"capa rasgada\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.numero").value(numero + "X"))
                .andExpect(jsonPath("$.observacoes").value("capa rasgada"));
    }

    /** Um agente com vários talões (1 → N): todos aparecem, com a data da entrega, e a contagem bate. */
    @Test
    void agenteComVariosTaloesMostraTodosComDataDeEntrega() throws Exception {
        var agente = cadastros.agente("Rute");
        for (String sufixo : new String[]{"A", "B", "C"})
            associar(criar(numero + sufixo, 10), agente.getAgenteId()).andExpect(status().is2xxSuccessful());
        String devolvido = criar(numero + "D", 20);
        associar(devolvido, agente.getAgenteId());
        postar("/taloes/" + devolvido + "/associacao/encerrar", "{\"motivo\":\"DEVOLUCAO\"}")
                .andExpect(status().is2xxSuccessful());

        mvc.perform(get("/taloes").param("agenteAtualId", agente.getAgenteId().toString())
                        .param("situacao", "COM_AGENTE").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(3))
                .andExpect(jsonPath("$.content[0].entregueEm").isNotEmpty())
                .andExpect(jsonPath("$.content[2].entregueEm").isNotEmpty());
        mvc.perform(get("/agentes/" + agente.getAgenteId()).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.quantidadeTaloesComAgente").value(3));
        // Devolvido: não está com ninguém, então não tem entrega em aberto; o histórico continua.
        mvc.perform(get("/taloes/" + devolvido).header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.entregueEm").doesNotExist())
                .andExpect(jsonPath("$.agenteAtual").doesNotExist());
        mvc.perform(get("/taloes/" + devolvido + "/associacoes").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void filtrarPorSituacaoEAgente() throws Exception {
        String id = criar(numero, 50);
        criar(numero + "Z", 50);
        var agente = cadastros.agente("Gil");
        associar(id, agente.getAgenteId());
        mvc.perform(get("/taloes").param("agenteAtualId", agente.getAgenteId().toString())
                        .param("situacao", "COM_AGENTE").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].numero").value(numero))
                .andExpect(jsonPath("$.content[0].agenteAtual.nome").value(agente.getNome()));
        mvc.perform(get("/taloes").param("numero", numero.toLowerCase()).param("valorFace", "50")
                        .header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.content.length()").value(2));
    }

    @Test
    void agenteRecebe403() throws Exception {
        String t = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/taloes").header("Authorization", bearer(t))).andExpect(status().isForbidden());
    }
}
