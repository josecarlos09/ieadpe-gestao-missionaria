package Api.Missoes.configs;

import org.springframework.boot.validation.autoconfigure.ValidationConfigurationCustomizer;
import tools.jackson.databind.ext.javatime.ser.LocalDateTimeSerializer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import tools.jackson.databind.module.SimpleModule;

import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Configuration
public class DateConfig {
    /**
     * Formato global de data e hora (LocalDateTime) na API, igual ao contrato: ISO-8601 sem fuso.
     * Exemplo: "2026-11-14T10:30:00".
     *
     * <p>Antes o padrão começava com aspas curvas (U+201C) e terminava com 'Z' fixo, o que gerava
     * "“2026-11-14T10:30:00Z": inválido para o JavaScript e com fuso UTC incorreto (o horário é de Recife).</p>
     */
    public static final String DATETIME_FORMAT = "yyyy-MM-dd'T'HH:mm:ss";

    @Bean
    public JsonMapperBuilderCustomizer jsonCustomizer() {
        // Jackson 3 (Spring Boot 4): o suporte a java.time já vem no databind; o formato entra por um módulo.
        return builder -> builder.addModule(new SimpleModule("formato-data-hora")
                .addSerializer(LocalDateTime.class, new LocalDateTimeSerializer(DateTimeFormatter.ofPattern(DATETIME_FORMAT))));
    }

    /**
     * Relógio da aplicação no fuso configurado (padrão America/Recife).
     * Injetado nos services no lugar de LocalDateTime.now(ZoneId.of("America/Recife")) repetido,
     * o que também permite fixar a data nos testes.
     */
    @Bean
    public Clock clock(@Value("${aplicacao.timezone:America/Recife}") String timezone) {
        Clock clock = Clock.system(ZoneId.of(timezone));
        Api.Missoes.utils.Relogio.definir(clock);
        return clock;
    }

    /**
     * Faz o Bean Validation usar o mesmo relógio da aplicação nas anotações temporais
     * ({@code @PastOrPresent}, {@code @FutureOrPresent}...).
     *
     * <p>Sem isso, "agora" seria calculado no fuso padrão da JVM: num servidor em UTC, uma data de negociação
     * até 3 horas no futuro (horário de Recife) passaria como presente.</p>
     */
    @Bean
    public ValidationConfigurationCustomizer relogioDaValidacao(Clock clock) {
        return configuration -> configuration.clockProvider(() -> clock);
    }
}
