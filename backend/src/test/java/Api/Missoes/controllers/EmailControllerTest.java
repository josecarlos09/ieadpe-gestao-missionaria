package Api.Missoes.controllers;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import com.jayway.jsonpath.JsonPath;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import jakarta.mail.Address;
import jakarta.mail.internet.MimeMessage;
import jakarta.mail.internet.MimeMultipart;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.UUID;

import static Api.Missoes.suporte.UsuariosTeste.bearer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Envio de relatório por e-mail: anexo, assunto e mensagem do usuário, histórico, falha registrada e reenvio. */
class EmailControllerTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    JavaMailSenderImpl remetente;

    @Autowired
    CircuitBreakerRegistry disjuntores;

    @org.springframework.test.context.bean.override.mockito.MockitoSpyBean
    Api.Missoes.services.EmailService email;

    String token;
    String hoje = LocalDate.now().toString();

    @BeforeEach
    void preparar() throws Exception {
        token = usuarios.token(mvc, usuarios.criar(PerfilUsuario.COORDENACAO));
    }

    private ResultActions enviar(String para, String formato) throws Exception {
        return mvc.perform(post("/emails").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"tipo\":\"geral\",\"formato\":\"" + formato + "\",\"desde\":\"" + hoje + "\",\"ate\":\""
                        + hoje + "\",\"destinatario\":\"" + para + "\",\"assunto\":\"Fechamento do mês\","
                        + "\"mensagem\":\"Pastor, segue o fechamento.\"}"));
    }

    private MimeMessage recebida(String para) throws Exception {
        for (MimeMessage m : SMTP.getReceivedMessages()) {
            Address[] destinos = m.getAllRecipients();
            if (destinos != null && Arrays.stream(destinos).anyMatch(a -> a.toString().equals(para))) return m;
        }
        return null;
    }

    @Test
    void enviaRelatorioComAnexoERegistraNoHistorico() throws Exception {
        String para = "pastor-" + UUID.randomUUID().toString().substring(0, 8) + "@igreja.test";
        enviar(para, "pdf").andExpect(status().isCreated())
                .andExpect(jsonPath("$.situacao").value("ENVIADO"))
                .andExpect(jsonPath("$.assunto").value("Fechamento do mês"));
        MimeMessage m = recebida(para);
        assertThat(m).isNotNull();
        assertThat(m.getSubject()).isEqualTo("Fechamento do mês");
        MimeMultipart partes = (MimeMultipart) m.getContent();
        boolean temPdf = false;
        String corpo = "";
        for (int i = 0; i < partes.getCount(); i++) {
            var parte = partes.getBodyPart(i);
            if (parte.getFileName() != null && parte.getFileName().endsWith(".pdf")) temPdf = true;
            if (parte.getContent() instanceof MimeMultipart alt) corpo += alt.getBodyPart(0).getContent();
            else if (parte.getContent() instanceof String texto) corpo += texto;
        }
        assertThat(temPdf).isTrue();
        assertThat(corpo).contains("Pastor, segue o fechamento.");
        mvc.perform(get("/emails").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].destinatario").value(para))
                .andExpect(jsonPath("$.content[0].situacao").value("ENVIADO"));
    }

    @Test
    void falhaDoServidorFicaRegistradaEReenvioFunciona() throws Exception {
        String para = "falha-" + UUID.randomUUID().toString().substring(0, 8) + "@igreja.test";
        int porta = remetente.getPort();
        String r;
        try {
            remetente.setPort(1);
            r = enviar(para, "xlsx").andExpect(status().isCreated())
                    .andExpect(jsonPath("$.situacao").value("FALHOU"))
                    .andExpect(jsonPath("$.erro").isNotEmpty())
                    .andReturn().getResponse().getContentAsString();
        } finally {
            remetente.setPort(porta);
            disjuntores.circuitBreaker("smtp").reset();
        }
        assertThat(recebida(para)).isNull();
        String id = JsonPath.read(r, "$.id");
        mvc.perform(post("/emails/" + id + "/reenvio").header("Authorization", bearer(token)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.situacao").value("ENVIADO"))
                .andExpect(jsonPath("$.reenvioDeId").value(id));
        assertThat(recebida(para)).isNotNull();
    }

    @Test
    void validaDestinatarioEFormato() throws Exception {
        enviar("nao-e-email", "pdf").andExpect(status().isBadRequest());
        enviar("ok@igreja.test", "doc").andExpect(status().isBadRequest());
    }

    @Test
    void informaQueOEnvioEstaConfigurado() throws Exception {
        mvc.perform(get("/emails/configuracao").header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.habilitado").value(true));
    }

    @Test
    void agenteNaoEnvia() throws Exception {
        String agente = usuarios.token(mvc, usuarios.criar(PerfilUsuario.AGENTE));
        mvc.perform(get("/emails").header("Authorization", bearer(agente))).andExpect(status().isForbidden());
    }

    @Test
    void servidorDeEmailEChamadoSemTransacaoAberta() throws Exception {
        // O SMTP pode demorar dezenas de segundos (tentativas e tempos-limite): nesse tempo nenhuma
        // conexão do banco pode ficar presa numa transação aberta.
        java.util.List<Boolean> comTransacao = new java.util.ArrayList<>();
        org.mockito.Mockito.doAnswer(chamada -> {
            comTransacao.add(org.springframework.transaction.support.TransactionSynchronizationManager
                    .isActualTransactionActive());
            return chamada.callRealMethod();
        }).when(email).enviar(org.mockito.ArgumentMatchers.any());

        enviar("sem-transacao-" + UUID.randomUUID() + "@igreja.org", "pdf").andExpect(status().isCreated())
                .andExpect(jsonPath("$.situacao").value("ENVIADO"));

        org.assertj.core.api.Assertions.assertThat(comTransacao).containsExactly(false);
    }
}
