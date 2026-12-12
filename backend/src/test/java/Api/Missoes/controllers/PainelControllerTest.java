package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import Api.Missoes.utils.Relogio;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Painel: os indicadores filtrados por área contam só os lançamentos daquela área. */
class PainelControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    String token;

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.PASTOR));
    }

    private ResultActions postar(String rota, String corpo) throws Exception {
        return mvc.perform(post(rota).header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(corpo));
    }

    private String prestar(AgenteModel ag, int valor, int folhas) throws Exception {
        String r = postar("/taloes", "{\"numero\":\"D" + UUID.randomUUID().toString().substring(0, 7)
                + "\",\"valorFace\":" + valor + "}").andReturn().getResponse().getContentAsString();
        String talao = JsonPath.read(r, "$.id");
        postar("/taloes/" + talao + "/associacao", "{\"agenteId\":\"" + ag.getAgenteId() + "\"}");
        String p = postar("/prestacoes", "{\"agenteId\":\"" + ag.getAgenteId() + "\",\"itens\":[{\"talaoId\":\""
                + talao + "\",\"quantidadeFolhas\":" + folhas + ",\"finalizaTalao\":false}]}")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(p, "$[0].id");
    }

    @Test
    void indicadoresDaAreaIgnoramPrestacoesExcluidas() throws Exception {
        AgenteModel ag = cadastros.agente("Painel");
        prestar(ag, 10, 4);
        String excluida = prestar(ag, 50, 2);
        mvc.perform(delete("/prestacoes/" + excluida).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        prestar(cadastros.agente("Outra área"), 100, 9);
        mvc.perform(get("/painel").param("areaId", ag.getArea().getId().toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.indicadores.folhasVendidas").value(4))
                .andExpect(jsonPath("$.indicadores.arrecadado").value(40.0))
                .andExpect(jsonPath("$.indicadores.arrecadadoHoje").value(40.0))
                .andExpect(jsonPath("$.indicadores.taloesEntregues").value(1))
                .andExpect(jsonPath("$.indicadores.agentesAtivos").value(1))
                .andExpect(jsonPath("$.porArea", hasSize(1)))
                .andExpect(jsonPath("$.porArea[0].valor").value(40.0))
                .andExpect(jsonPath("$.desempenhoAgentes[0].nome").value(ag.getNome()))
                .andExpect(jsonPath("$.ultimasPrestacoes", hasSize(1)))
                // Folhas por valor de face: a de R$ 50 foi excluída e a de R$ 100 é de outra área.
                .andExpect(jsonPath("$.vendasPorValor", hasSize(5)))
                .andExpect(jsonPath("$.vendasPorValor[1].valorFace").value(10.0))
                .andExpect(jsonPath("$.vendasPorValor[1].folhas").value(4))
                .andExpect(jsonPath("$.vendasPorValor[1].valor").value(40.0))
                .andExpect(jsonPath("$.vendasPorValor[3].valorFace").value(50.0))
                .andExpect(jsonPath("$.vendasPorValor[3].folhas").value(0))
                .andExpect(jsonPath("$.vendasPorValor[4].folhas").value(0));
    }

    @Test
    void evolucaoTemDozeMesesTerminandoNoMesDoFim() throws Exception {
        String hoje = LocalDate.now().toString();
        mvc.perform(get("/painel").param("desde", hoje).param("ate", hoje).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evolucaoMensal", hasSize(12)))
                .andExpect(jsonPath("$.evolucaoMensal[11].mes").value(hoje.substring(0, 7)))
                .andExpect(jsonPath("$.desde").value(hoje));
    }

    @Test
    void periodoPersonalizadoIncluiODiaFinalESeCombinaComACongregacao() throws Exception {
        AgenteModel ag = cadastros.agente("Período");
        prestar(ag, 10, 3);
        prestar(cadastros.agente("Outra congregação"), 100, 9);
        LocalDate hoje = Relogio.agora().toLocalDate();
        String congregacao = ag.getCongregacao().getId().toString();
        // O dia final entra: um período que termina hoje conta a prestação feita hoje.
        mvc.perform(get("/painel").param("desde", hoje.minusDays(20).toString()).param("ate", hoje.toString())
                        .param("congregacaoId", congregacao).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.desde").value(hoje.minusDays(20).toString()))
                .andExpect(jsonPath("$.ate").value(hoje.toString()))
                .andExpect(jsonPath("$.indicadores.folhasVendidas").value(3))
                .andExpect(jsonPath("$.indicadores.arrecadado").value(30.0))
                .andExpect(jsonPath("$.vendasPorValor[1].folhas").value(3))
                .andExpect(jsonPath("$.vendasPorValor[4].folhas").value(0))
                .andExpect(jsonPath("$.porCongregacao", hasSize(1)));
        // Congregação e área juntas: as duas condições valem ao mesmo tempo.
        mvc.perform(get("/painel").param("congregacaoId", congregacao)
                        .param("areaId", ag.getArea().getId().toString()).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.indicadores.folhasVendidas").value(3))
                .andExpect(jsonPath("$.vendasPorValor[1].folhas").value(3));
        // Um período que termina ontem não mistura a prestação de hoje.
        mvc.perform(get("/painel").param("desde", hoje.minusDays(20).toString())
                        .param("ate", hoje.minusDays(1).toString())
                        .param("congregacaoId", congregacao).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.indicadores.folhasVendidas").value(0))
                .andExpect(jsonPath("$.indicadores.arrecadado").value(0))
                .andExpect(jsonPath("$.vendasPorValor[1].folhas").value(0))
                .andExpect(jsonPath("$.porCongregacao", hasSize(0)));
    }

    @Test
    void periodoComFimAntesDoInicioRecusado422() throws Exception {
        LocalDate hoje = Relogio.agora().toLocalDate();
        mvc.perform(get("/painel").param("desde", hoje.toString()).param("ate", hoje.minusDays(1).toString())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void agenteNaoVeOPainel() throws Exception {
        String agente = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/painel").header("Authorization", bearer(agente))).andExpect(status().isForbidden());
    }
}
