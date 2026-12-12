package Api.Missoes.configs.observabilidade;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.stereotype.Component;

/**
 * Auditoria das tentativas de login ({@code POST /autenticacao/login}).
 *
 * <p>O Spring Security publica um evento a cada login com nome e senha (o filtro JWT não gera eventos).
 * Aqui cada tentativa é:</p>
 * <ul>
 *   <li>registrada no log: sucesso em INFO, falha em WARN com o motivo (a senha nunca é registrada);</li>
 *   <li>contada na métrica {@code cestabasica.autenticacao} com as tags {@code resultado} (sucesso/falha) e
 *       {@code motivo} (classe da exceção), visível em {@code /actuator/metrics} e {@code /actuator/prometheus}.
 *       Um pico de falhas indica tentativa de força bruta.</li>
 * </ul>
 */
@Component
public class AuditoriaAutenticacaoListener {

    static final String METRICA = "missoes.autenticacao";

    private static final Logger logger = LoggerFactory.getLogger("auditoria.autenticacao");

    private final MeterRegistry meterRegistry;

    // Trilha persistente (V21). Opcional só para os testes que montam o listener à mão.
    private Api.Missoes.services.AuditoriaService auditoria;

    public AuditoriaAutenticacaoListener(MeterRegistry meterRegistry) {
        this.meterRegistry = meterRegistry;
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setAuditoria(Api.Missoes.services.AuditoriaService auditoria) {
        this.auditoria = auditoria;
    }

    // Grava em transação própria. Uma falha aqui (banco fora do ar) não muda a resposta do login: o erro vai para o
    // log e para a métrica missoes.auditoria.falhas.gravacao, e o login segue o caminho normal (sem banco, ele próprio
    // já falha com 503).
    private void persistir(Api.Missoes.enums.OperacaoAuditoria acao, Object registroId, String usuario,
                           java.util.Map<String, ?> detalhes, Api.Missoes.enums.ResultadoAuditoria resultado) {
        if (auditoria == null) {
            return;
        }
        try {
            auditoria.registrarIsolado(acao, "USUARIO", registroId, detalhes, resultado, usuario);
        } catch (RuntimeException e) {
            logger.error("Falha ao gravar a auditoria de login ({}): {}", acao, e.getClass().getSimpleName());
            // Além do log, uma métrica: a falha não pode passar despercebida no monitoramento.
            Counter.builder("missoes.auditoria.falhas.gravacao")
                    .description("Registros de auditoria que não puderam ser gravados")
                    .tag("operacao", acao.name())
                    .register(meterRegistry).increment();
        }
    }

    @EventListener
    public void sucesso(AuthenticationSuccessEvent evento) {
        logger.info("Login bem-sucedido: usuario={}", nomeSeguro(evento.getAuthentication().getName()));
        contador("sucesso", "-").increment();
        Object id = evento.getAuthentication().getPrincipal() instanceof Api.Missoes.configs.security.UsuarioDetailsImpl u
                ? u.getUsuarioId() : null;
        persistir(Api.Missoes.enums.OperacaoAuditoria.LOGIN, id, nomeSeguro(evento.getAuthentication().getName()), null,
                Api.Missoes.enums.ResultadoAuditoria.SUCESSO);
    }

    @EventListener
    public void falha(AbstractAuthenticationFailureEvent evento) {
        String motivo = evento.getException().getClass().getSimpleName();
        logger.warn("Falha de login: usuario={} motivo={}", nomeSeguro(evento.getAuthentication().getName()), motivo);
        contador("falha", motivo).increment();
        persistir(Api.Missoes.enums.OperacaoAuditoria.LOGIN_FALHA, null, nomeSeguro(evento.getAuthentication().getName()),
                java.util.Map.of("motivo", motivo), Api.Missoes.enums.ResultadoAuditoria.FALHA);
    }

    private Counter contador(String resultado, String motivo) {
        return Counter.builder(METRICA)
                .description("Tentativas de login por resultado")
                .tag("resultado", resultado)
                .tag("motivo", motivo)
                .register(meterRegistry);
    }

    /** O mesmo tratamento de {@link #nomeSeguro}, para quem registra tentativas fora deste listener. */
    public static String nomeSeguroPublico(String nome) {
        return nomeSeguro(nome);
    }

    // O nome vem do corpo da requisição: remove quebras de linha (injeção de log) e limita o tamanho.
    static String nomeSeguro(String nome) {
        if (nome == null) {
            return "";
        }
        String limpo = nome.replaceAll("[\\r\\n\\t]", "_");
        return limpo.length() > 60 ? limpo.substring(0, 60) : limpo;
    }
}
