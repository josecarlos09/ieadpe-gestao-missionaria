package Api.Missoes.documents;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.models.AgenteModel;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.suporte.CadastrosTeste;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class ExtratoTalaoDocumentTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    CadastrosTeste cadastros;

    String admin;
    String numero;
    String talao;
    AgenteModel ana;
    String tokenAna;

    @BeforeEach
    void preparar() throws Exception {
        admin = usuarios.token(mvc, usuarios.criar(PerfilUsuario.PASTOR));
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        ana = cadastros.agente("Ana Clara", u);
        tokenAna = usuarios.token(mvc, u);
        numero = "E" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        String r = mvc.perform(post("/taloes").header("Authorization", bearer(admin)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"numero\":\"" + numero + "\",\"valorFace\":50}")).andReturn().getResponse().getContentAsString();
        talao = JsonPath.read(r, "$.id");
        mvc.perform(post("/taloes/" + talao + "/associacao").header("Authorization", bearer(admin))
                .contentType(MediaType.APPLICATION_JSON).content("{\"agenteId\":\"" + ana.getAgenteId() + "\"}"))
                .andExpect(status().isOk());
    }

    private String texto(byte[] pdf) throws Exception {
        try (var doc = Loader.loadPDF(pdf)) {
            return new PDFTextStripper().getText(doc);
        }
    }

    private byte[] baixar(String rota, String token) throws Exception {
        return mvc.perform(get(rota).header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF))
                .andExpect(header().string("Content-Disposition", containsString("talao-" + numero + "-50.pdf")))
                .andReturn().getResponse().getContentAsByteArray();
    }

    @Test
    void extratoTrazIgrejaNumeroValorEAgente() throws Exception {
        String t = texto(baixar("/taloes/" + talao + "/extrato.pdf", admin));
        assertThat(t).contains("Assembleia de Deus em Pernambuco").contains("Departamento de Missões")
                .contains(numero).contains("R$ 50,00").contains(ana.getNome()).contains(ana.getArea().getNome());
    }

    @Test
    void extratoListaAssociacoesETemEspacoDeConferencia() throws Exception {
        String t = texto(baixar("/taloes/" + talao + "/extrato.pdf", admin));
        assertThat(t).contains("HISTÓRICO DE ENTREGAS").contains("Em andamento").contains("Conferido por");
    }

    @Test
    void agenteBaixaOProprioExtrato() throws Exception {
        String t = texto(baixar("/me/taloes/" + talao + "/extrato.pdf", tokenAna));
        assertThat(t).contains(numero);
    }

    @Test
    void agenteNaoBaixaExtratoDeOutro() throws Exception {
        UsuarioModel u = usuarios.criar(PerfilUsuario.AGENTE);
        cadastros.agente("Bia", u);
        mvc.perform(get("/me/taloes/" + talao + "/extrato.pdf").header("Authorization", bearer(usuarios.token(mvc, u))))
                .andExpect(status().isNotFound());
    }
}
