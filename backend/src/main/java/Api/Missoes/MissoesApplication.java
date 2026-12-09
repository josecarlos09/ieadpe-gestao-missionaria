package Api.Missoes;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * API do Sistema de Gestão do Departamento de Missões da IEADPE, Filial Caruaru.
 */
@SpringBootApplication
@EnableScheduling
public class MissoesApplication {

    public static void main(String[] args) {
        SpringApplication.run(MissoesApplication.class, args);
    }
}
