package Api.Missoes.configs.security;

import Api.Missoes.exceptions.TentativasExcedidasException;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

/**
 * Limite de tentativas de login com senha errada (VUL-04 / PP-04: força bruta e consumo de CPU pelo bcrypt).
 *
 * <p>Três contadores, todos com janela de {@code aplicacao.login.bloqueio-minutos} (padrão 15) e bloqueio
 * progressivo (a duração dobra a cada novo bloqueio da mesma chave, até {@code bloqueio-maximo-minutos}):</p>
 * <ul>
 *     <li><b>usuário + IP</b> ({@code max-falhas-usuario}, padrão 5): trava esse usuário naquele IP. Não atinge o
 *     mesmo usuário em outro dispositivo nem outro usuário do mesmo IP (escritório, NAT).</li>
 *     <li><b>conta</b> ({@code max-falhas-conta}, padrão 20): ataque distribuído contra um único usuário a partir
 *     de muitos IPs. Trava só essa conta; os demais usuários seguem entrando.</li>
 *     <li><b>IP</b> ({@code max-falhas-ip}, padrão 100): muitas contas tentadas a partir da mesma origem
 *     (credential stuffing). O limite é alto para não travar uma equipe inteira atrás do mesmo IP.</li>
 * </ul>
 * <p>Durante o bloqueio, o login responde 429 com {@code Retry-After}, <b>sem</b> conferir a senha (o bcrypt não
 * roda) e com a mesma mensagem para contas existentes ou não. Um login correto zera o contador usuário + IP.</p>
 *
 * <p>Os contadores ficam no PostgreSQL ({@link ArmazenamentoTentativasBanco}): valem para todas as réplicas e
 * sobrevivem a reinícios. O IP é o da conexão já tratado pelo Tomcat: {@code X-Forwarded-For} só é aceito de
 * proxies listados em {@code TRUSTED_PROXIES} (ver application.yaml e docker-compose.yml).</p>
 */
@Component
public class LimiteTentativasLogin {

    private static final Logger logger = LogManager.getLogger(LimiteTentativasLogin.class);

    private final int maxFalhasUsuario;
    private final int maxFalhasConta;
    private final int maxFalhasIp;
    private final Duration janela;
    private final Duration bloqueioMaximo;
    private final Clock clock;
    private final ArmazenamentoTentativas armazenamento;

    @Autowired
    public LimiteTentativasLogin(@Value("${aplicacao.login.max-falhas-usuario:5}") int maxFalhasUsuario,
                                 @Value("${aplicacao.login.max-falhas-conta:20}") int maxFalhasConta,
                                 @Value("${aplicacao.login.max-falhas-ip:100}") int maxFalhasIp,
                                 @Value("${aplicacao.login.bloqueio-minutos:15}") long bloqueioMinutos,
                                 @Value("${aplicacao.login.bloqueio-maximo-minutos:1440}") long bloqueioMaximoMinutos,
                                 Clock clock, ArmazenamentoTentativas armazenamento) {
        this.maxFalhasUsuario = maxFalhasUsuario;
        this.maxFalhasConta = maxFalhasConta;
        this.maxFalhasIp = maxFalhasIp;
        this.janela = Duration.ofMinutes(bloqueioMinutos);
        this.bloqueioMaximo = Duration.ofMinutes(Math.max(bloqueioMinutos, bloqueioMaximoMinutos));
        this.clock = clock;
        this.armazenamento = armazenamento;
    }

    /** Testes de unidade: contadores em memória, máximo por conta 4× o do usuário. */
    public LimiteTentativasLogin(int maxFalhasUsuario, int maxFalhasIp, long bloqueioMinutos, Clock clock) {
        this(maxFalhasUsuario, maxFalhasUsuario * 4, maxFalhasIp, bloqueioMinutos, 24 * 60, clock,
                new ArmazenamentoTentativasMemoria());
    }

    /**
     * Antes de conferir a senha: lança {@link TentativasExcedidasException} (HTTP 429) se a origem ou a conta estiver
     * bloqueada.
     */
    public void verificar(String ip, String usuario) {
        Instant agora = clock.instant();
        Instant ate = armazenamento.bloqueadoAte(List.of(chaveUsuario(ip, usuario), chaveConta(usuario), chaveIp(ip)), agora);
        if (ate != null) {
            throw new TentativasExcedidasException(Math.max(1, Duration.between(agora, ate).toSeconds()));
        }
    }

    // Senha errada: soma uma falha nos três contadores.
    public void registrarFalha(String ip, String usuario) {
        Instant agora = clock.instant();
        Instant ate = armazenamento.registrarFalha(chaveUsuario(ip, usuario), maxFalhasUsuario, agora, janela, janela, bloqueioMaximo);
        if (ate != null) {
            logger.warn("Login bloqueado até {}: {} falhas seguidas do IP {} para o usuário informado.", ate, maxFalhasUsuario, ip);
        }
        ate = armazenamento.registrarFalha(chaveConta(usuario), maxFalhasConta, agora, janela, janela, bloqueioMaximo);
        if (ate != null) {
            logger.warn("Conta bloqueada para login até {}: {} falhas na janela, de qualquer IP.", ate, maxFalhasConta);
        }
        ate = armazenamento.registrarFalha(chaveIp(ip), maxFalhasIp, agora, janela, janela, bloqueioMaximo);
        if (ate != null) {
            logger.warn("Login bloqueado até {} para o IP {}: {} falhas na janela.", ate, ip, maxFalhasIp);
        }
    }

    // Login correto: zera o contador usuário + IP (os de conta e IP seguem a janela, para não servirem de "reset").
    public void registrarSucesso(String ip, String usuario) {
        armazenamento.limpar(chaveUsuario(ip, usuario));
    }

    /** Limpeza periódica dos contadores parados (chamada pelo agendamento). */
    /**
     * Pedidos de recuperação de senha: até {@value #RECUPERACOES_POR_ORIGEM} por origem e
     * {@value #RECUPERACOES_NO_TOTAL} no total por hora. Cada pedido pode virar um e-mail: sem isto, um script
     * trocando de login esgotaria a cota do servidor SMTP (e travaria também o envio dos relatórios).
     * Conta antes de procurar o usuário, então não revela se ele existe.
     */
    public boolean permitirRecuperacao(String ip) {
        Instant agora = clock.instant();
        String origem = "recuperacao|ip|" + (ip == null ? "" : ip);
        String total = "recuperacao|total";
        if (armazenamento.bloqueadoAte(List.of(origem, total), agora) != null) return false;
        Duration hora = Duration.ofHours(1);
        armazenamento.registrarFalha(origem, RECUPERACOES_POR_ORIGEM, agora, hora, hora, hora);
        armazenamento.registrarFalha(total, RECUPERACOES_NO_TOTAL, agora, hora, hora, hora);
        return true;
    }

    static final int RECUPERACOES_POR_ORIGEM = 10;
    static final int RECUPERACOES_NO_TOTAL = 60;

    public int limparAntigos() {
        return armazenamento.limparAntigos(clock.instant());
    }

    private static String nome(String usuario) {
        String n = usuario == null ? "" : usuario.strip().toLowerCase(Locale.ROOT);
        return n.length() > 150 ? n.substring(0, 150) : n;
    }

    private static String chaveIp(String ip) {
        return "ip:" + ip;
    }

    private static String chaveConta(String usuario) {
        return "conta:" + nome(usuario);
    }

    private static String chaveUsuario(String ip, String usuario) {
        return "usr:" + ip + "|" + nome(usuario);
    }
}
