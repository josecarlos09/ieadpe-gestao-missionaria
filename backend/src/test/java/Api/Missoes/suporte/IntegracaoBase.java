package Api.Missoes.suporte;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Base dos testes de integração: PostgreSQL 17 e Redis 7.4 reais em contêiner, iniciados uma única vez por execução
 * (padrão singleton do Testcontainers) e compartilhados por todas as classes de teste.
 *
 * <p>As mesmas imagens do Docker Compose de produção, para que o comportamento testado seja o mesmo do implantado.</p>
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(UsuariosTeste.class)
public abstract class IntegracaoBase {

    public static final String SENHA_REDIS = "senha-redis-de-teste";

    /** Segredo JWT exclusivo dos testes (64 bytes em Base64). */
    public static final String JWT_SECRET_TESTE =
            "dGVzdGUtbWlzc29lcy1zZWdyZWRvLWp3dC1jb20tc2Vzc2VudGEtZS1xdWF0cm8tYnl0ZXMtcGFyYS10ZXN0ZXM=";

    public static final PostgreSQLContainer POSTGRES =
            new PostgreSQLContainer(DockerImageName.parse("postgres:17.12-alpine"))
                    .withDatabaseName("missoes")
                    .withUsername("missoes_dono")
                    .withPassword("senha-dono-teste");

    protected static final GenericContainer<?> REDIS =
            new GenericContainer<>(DockerImageName.parse("redis:7.4.9-alpine"))
                    .withCommand("redis-server", "--requirepass", SENHA_REDIS, "--save", "", "--appendonly", "no")
                    .withExposedPorts(6379);

    /** Servidor SMTP de teste, em memória, compartilhado por todas as classes. */
    public static final com.icegreen.greenmail.util.GreenMail SMTP =
            new com.icegreen.greenmail.util.GreenMail(com.icegreen.greenmail.util.ServerSetupTest.SMTP.dynamicPort());

    static {
        POSTGRES.start();
        REDIS.start();
        SMTP.start();
    }

    @DynamicPropertySource
    static void propriedades(DynamicPropertyRegistry registro) {
        registro.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registro.add("spring.datasource.username", POSTGRES::getUsername);
        registro.add("spring.datasource.password", POSTGRES::getPassword);
        registro.add("spring.data.redis.host", REDIS::getHost);
        registro.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
        registro.add("spring.data.redis.password", () -> SENHA_REDIS);
        registro.add("aplicacao.redis.habilitado", () -> "true");
        registro.add("autorizacao.jwtSecret", () -> JWT_SECRET_TESTE);
        // Todos os testes fazem login do mesmo IP (127.0.0.1): o limite por IP não pode vazar de um teste para outro.
        registro.add("aplicacao.login.max-falhas-ip", () -> "100000");
        registro.add("spring.mail.host", () -> "127.0.0.1");
        registro.add("spring.mail.port", () -> SMTP.getSmtp().getPort());
        registro.add("aplicacao.email.remetente", () -> "missoes@teste.local");
        registro.add("spring.mail.properties.mail.smtp.auth", () -> "false");
        registro.add("resilience4j.retry.instances.smtp.wait-duration", () -> "10ms");
    }
}
