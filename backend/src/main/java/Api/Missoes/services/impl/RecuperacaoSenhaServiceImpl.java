package Api.Missoes.services.impl;

import Api.Missoes.configs.security.LimiteTentativasLogin;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.TokenRecuperacaoModel;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.AgenteRepository;
import Api.Missoes.repositorys.TokenRecuperacaoRepository;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.EmailService;
import Api.Missoes.services.RecuperacaoSenhaService;
import Api.Missoes.utils.Relogio;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.task.TaskExecutor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class RecuperacaoSenhaServiceImpl implements RecuperacaoSenhaService {

    private static final Logger LOG = LoggerFactory.getLogger(RecuperacaoSenhaServiceImpl.class);
    private static final int MINUTOS_VALIDADE = 30;
    private static final int PEDIDOS_POR_HORA = 3;
    private static final String LINK_INVALIDO = "Este link de redefinição é inválido ou expirou. Peça um novo.";

    private final SecureRandom aleatorio = new SecureRandom();
    private final UsuarioRepository usuarios;
    private final AgenteRepository agentes;
    private final TokenRecuperacaoRepository tokens;
    private final EmailService email;
    private final PasswordEncoder encoder;
    private final AuditoriaService auditoria;
    private final LimiteTentativasLogin limiteTentativas;
    private final TaskExecutor executor;
    private final String urlPublica;

    public RecuperacaoSenhaServiceImpl(UsuarioRepository usuarios, AgenteRepository agentes,
                                       TokenRecuperacaoRepository tokens, EmailService email, PasswordEncoder encoder,
                                       AuditoriaService auditoria, LimiteTentativasLogin limiteTentativas,
                                       @org.springframework.beans.factory.annotation.Qualifier("applicationTaskExecutor")
                                       TaskExecutor executor,
                                       @Value("${aplicacao.email.url-publica}") String urlPublica) {
        this.usuarios = usuarios;
        this.agentes = agentes;
        this.tokens = tokens;
        this.email = email;
        this.encoder = encoder;
        this.auditoria = auditoria;
        this.limiteTentativas = limiteTentativas;
        this.executor = executor;
        this.urlPublica = urlPublica.endsWith("/") ? urlPublica.substring(0, urlPublica.length() - 1) : urlPublica;
    }

    @Override
    public boolean disponivel() {
        return email.habilitado();
    }

    @Override
    @Transactional
    public void solicitar(String identificador, String ip) {
        if (!email.habilitado()) return;
        if (!limiteTentativas.permitirRecuperacao(ip)) return;
        String id = identificador.strip();
        Optional<UsuarioModel> achado = usuarios.findByLoginIgnoreCase(id);
        if (achado.isEmpty() && id.contains("@")) {
            List<UsuarioModel> porEmail = usuarios.findByEmailIgnoreCase(id);
            if (porEmail.size() == 1) achado = Optional.of(porEmail.getFirst());
        }
        if (achado.isEmpty() || !achado.get().ativo()) return;
        UsuarioModel u = achado.get();
        String destino = destinoDe(u);
        if (destino == null) return;
        LocalDateTime agora = Relogio.agora();
        if (tokens.countByUsuarioUsuarioIdAndCriadoEmAfter(u.getUsuarioId(), agora.minusHours(1)) >= PEDIDOS_POR_HORA) {
            return;
        }
        byte[] bruto = new byte[32];
        aleatorio.nextBytes(bruto);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bruto);
        TokenRecuperacaoModel t = new TokenRecuperacaoModel();
        t.setUsuario(u);
        t.setTokenHash(hash(token));
        t.setCriadoEm(agora);
        t.setExpiraEm(agora.plusMinutes(MINUTOS_VALIDADE));
        tokens.saveAndFlush(t);
        auditoria.registrarComo(u.getUsuarioId(), u.getLogin(), OperacaoAuditoria.SENHA_RECUPERACAO_SOLICITADA,
                "USUARIO", u.getUsuarioId(), Map.of("ip", ip == null ? "" : ip));
        String texto = "Olá, " + u.getNome() + ".\n\n"
                + "Recebemos um pedido para redefinir a sua senha no sistema do Departamento de Missões.\n"
                + "Para escolher uma nova senha, abra o link abaixo (vale por " + MINUTOS_VALIDADE
                + " minutos e só pode ser usado uma vez):\n\n"
                + urlPublica + "/redefinir-senha?token=" + token + "\n\n"
                + "Se não foi você, ignore este e-mail: a sua senha continua a mesma.\n\n"
                + "Departamento de Missões · IEADPE Filial Caruaru\n";
        // Fora da requisição: o tempo de resposta não revela se o usuário existe.
        executor.execute(() -> {
            try {
                email.enviar(new EmailService.Mensagem(destino, "Redefinição de senha — Missões IEADPE Caruaru",
                        texto, null));
            } catch (EmailService.FalhaEnvioException e) {
                LOG.warn("E-mail de recuperação não enviado: {}", e.getMessage());
            }
        });
    }

    @Override
    @Transactional
    public void redefinir(String token, String novaSenha, String ip) {
        TokenRecuperacaoModel t = tokens.findByTokenHash(hash(token))
                .orElseThrow(() -> new RegraNegocioException(LINK_INVALIDO));
        LocalDateTime agora = Relogio.agora();
        UsuarioModel u = t.getUsuario();
        if (t.getUsadoEm() != null || !agora.isBefore(t.getExpiraEm()) || !u.ativo()) {
            throw new RegraNegocioException(LINK_INVALIDO);
        }
        u.setSenha(encoder.encode(novaSenha));
        u.incrementarVersaoCredencial();
        usuarios.saveAndFlush(u);
        tokens.invalidarDoUsuario(u.getUsuarioId(), agora);
        limiteTentativas.registrarSucesso(ip, u.getLogin());
        auditoria.registrarComo(u.getUsuarioId(), u.getLogin(), OperacaoAuditoria.SENHA_RECUPERADA, "USUARIO",
                u.getUsuarioId(), null);
    }

    private String destinoDe(UsuarioModel u) {
        if (StringUtils.hasText(u.getEmail())) return u.getEmail();
        return agentes.findByUsuarioUsuarioId(u.getUsuarioId()).map(a -> a.getEmail())
                .filter(StringUtils::hasText).orElse(null);
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
