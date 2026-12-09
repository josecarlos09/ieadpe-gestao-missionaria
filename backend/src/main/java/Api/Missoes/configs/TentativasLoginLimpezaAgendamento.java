package Api.Missoes.configs;

import Api.Missoes.configs.security.LimiteTentativasLogin;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Apaga os contadores de tentativas de login parados há mais de um dia (V23). Um contador vencido já não bloqueia
 * ninguém; a limpeza só evita que a tabela cresça. De hora em hora (minuto 25).
 */
@Configuration
public class TentativasLoginLimpezaAgendamento {

    private static final Logger logger = LogManager.getLogger(TentativasLoginLimpezaAgendamento.class);

    private final LimiteTentativasLogin limite;

    public TentativasLoginLimpezaAgendamento(LimiteTentativasLogin limite) {
        this.limite = limite;
    }

    @Scheduled(cron = "${aplicacao.login.cron-limpeza:0 25 * * * *}", zone = "${aplicacao.timezone:America/Recife}")
    public void limpar() {
        try {
            int apagados = limite.limparAntigos();
            if (apagados > 0) {
                logger.info("Contadores de tentativas de login antigos apagados: {}.", apagados);
            }
        } catch (RuntimeException e) {
            logger.error("Falha ao apagar contadores de tentativas de login: {}", e.getMessage(), e);
        }
    }
}
