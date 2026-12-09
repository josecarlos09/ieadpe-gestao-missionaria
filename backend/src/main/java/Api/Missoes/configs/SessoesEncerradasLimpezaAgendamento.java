package Api.Missoes.configs;

import Api.Missoes.configs.security.SessoesEncerradas;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Scheduled;

import java.time.Instant;

/**
 * Apaga as sessões encerradas (V28) cujo token já expirou: um token vencido é recusado de qualquer jeito, então a
 * linha não serve mais. Horário: {@code aplicacao.login.cron-limpeza-sessoes} (padrão: de hora em hora, aos 35 min).
 */
@Configuration
public class SessoesEncerradasLimpezaAgendamento {

    private static final Logger logger = LogManager.getLogger(SessoesEncerradasLimpezaAgendamento.class);

    private final SessoesEncerradas sessoes;

    public SessoesEncerradasLimpezaAgendamento(SessoesEncerradas sessoes) {
        this.sessoes = sessoes;
    }

    @Scheduled(cron = "${aplicacao.login.cron-limpeza-sessoes:0 35 * * * *}", zone = "${aplicacao.timezone:America/Recife}")
    public void limpar() {
        try {
            int apagadas = sessoes.limparExpiradas(Instant.now());
            if (apagadas > 0) {
                logger.info("Sessões encerradas já expiradas apagadas: {}.", apagadas);
            }
        } catch (RuntimeException e) {
            logger.error("Falha ao apagar as sessões encerradas expiradas: {}", e.getMessage(), e);
        }
    }
}
