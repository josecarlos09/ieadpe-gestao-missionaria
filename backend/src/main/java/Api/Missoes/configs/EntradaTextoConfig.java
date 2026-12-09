package Api.Missoes.configs;

import tools.jackson.databind.JacksonModule;
import tools.jackson.databind.module.SimpleModule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Registra no ObjectMapper do Spring o {@link TextoEntradaDeserializer} para todos os campos texto
 * (o Spring Boot adiciona automaticamente os beans {@link Module} ao ObjectMapper).
 */
@Configuration
public class EntradaTextoConfig {

    @Bean
    public JacksonModule textoEntradaModule() {
        SimpleModule modulo = new SimpleModule("texto-entrada");
        modulo.addDeserializer(String.class, new TextoEntradaDeserializer());
        return modulo;
    }
}
