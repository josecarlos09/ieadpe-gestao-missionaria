package Api.Missoes.services.impl;

import Api.Missoes.services.EmailService;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import io.github.resilience4j.retry.Retry;
import io.github.resilience4j.retry.RetryRegistry;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;

@Service
public class EmailServiceImpl implements EmailService {

    private static final Logger LOG = LoggerFactory.getLogger(EmailServiceImpl.class);

    private final ObjectProvider<JavaMailSender> remetentes;
    private final Retry retry;
    private final CircuitBreaker disjuntor;
    private final String remetente;

    public EmailServiceImpl(ObjectProvider<JavaMailSender> remetentes, RetryRegistry retries,
                            CircuitBreakerRegistry disjuntores,
                            @Value("${aplicacao.email.remetente:}") String remetente) {
        this.remetentes = remetentes;
        this.retry = retries.retry("smtp");
        this.disjuntor = disjuntores.circuitBreaker("smtp");
        this.remetente = remetente;
    }

    @Override
    public boolean habilitado() {
        JavaMailSender s = remetentes.getIfAvailable();
        return s instanceof JavaMailSenderImpl impl ? StringUtils.hasText(impl.getHost()) : s != null;
    }

    @Override
    public int enviar(Mensagem m) {
        if (!habilitado()) {
            throw new FalhaEnvioException("O envio de e-mail não está configurado.", 0, null);
        }
        JavaMailSender s = remetentes.getObject();
        AtomicInteger tentativas = new AtomicInteger();
        Runnable envio = () -> {
            tentativas.incrementAndGet();
            s.send(montar(s, m));
        };
        try {
            CircuitBreaker.decorateRunnable(disjuntor, Retry.decorateRunnable(retry, envio)).run();
            return tentativas.get();
        } catch (CallNotPermittedException e) {
            throw new FalhaEnvioException("O servidor de e-mail falhou várias vezes seguidas. Tente de novo em "
                    + "alguns minutos.", tentativas.get(), e);
        } catch (MailAuthenticationException e) {
            LOG.warn("SMTP recusou a autenticação: {}", e.getClass().getSimpleName());
            throw new FalhaEnvioException("O servidor de e-mail recusou o usuário ou a senha configurados.",
                    tentativas.get(), e);
        } catch (MailException e) {
            LOG.warn("Falha no envio de e-mail depois de {} tentativa(s): {}", tentativas.get(),
                    e.getClass().getSimpleName());
            throw new FalhaEnvioException("Não foi possível entregar ao servidor de e-mail depois de "
                    + tentativas.get() + " tentativa(s).", tentativas.get(), e);
        }
    }

    private MimeMessage montar(JavaMailSender s, Mensagem m) {
        try {
            MimeMessage mime = s.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(mime, m.anexo() != null, StandardCharsets.UTF_8.name());
            if (StringUtils.hasText(remetente)) h.setFrom(remetente);
            h.setTo(m.para());
            h.setSubject(m.assunto());
            h.setText(m.texto(), false);
            if (m.anexo() != null) {
                h.addAttachment(m.anexo().nome(), new ByteArrayResource(m.anexo().conteudo()), m.anexo().tipo());
            }
            return mime;
        } catch (MessagingException e) {
            throw new org.springframework.mail.MailPreparationException("Mensagem inválida.", e);
        }
    }
}
