package Api.Missoes.configs.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.MalformedJwtException;
import io.jsonwebtoken.UnsupportedJwtException;
import io.jsonwebtoken.io.DecodingException;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SignatureException;
import jakarta.annotation.PostConstruct;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;
import java.util.UUID;

/**
 * Classe responsável por fornecer funcionalidades para geração e validação de tokens JWT na aplicação.
 *
 * <p>O segredo é lido da variável de ambiente {@code JWT_SECRET} (antes ficava escrito no application.yaml).
 * Deve ser um valor em Base64 com pelo menos 32 bytes (256 bits), por exemplo: {@code openssl rand -base64 64}.
 * A aplicação não sobe se o segredo estiver ausente ou curto demais.</p>
 */
@Component
public class TokenJwt {

    private static final Logger logger = LogManager.getLogger(TokenJwt.class);

    // Claim com a versão da credencial do usuário.
    public static final String CLAIM_VERSAO_CREDENCIAL = "ver";

    // Tamanho mínimo da chave HMAC-SHA exigido pela especificação (256 bits).
    private static final int TAMANHO_MINIMO_CHAVE_BYTES = 32;

    //Chave secreta utilizada para assinar os tokens JWT.
    @Value("${autorizacao.jwtSecret}")
    private String jwtSecret;

    //Tempo de expiração do token JWT em milissegundos.
    @Value("${autorizacao.jwtExpirationMs}")
    private long jwtExpirationMs;

    // Chave calculada uma única vez na inicialização.
    private SecretKey secretKey;

    // Relógio usado na emissão e na validação da expiração. Injetável (bean Clock da aplicação) para que os
    // testes provem a expiração de 12 h sem esperar: avançam o relógio.
    private Clock clock = Clock.systemUTC();

    @Autowired(required = false)
    public void setClock(Clock clock) {
        this.clock = clock;
    }

    /**
     * Valida o segredo na inicialização (falha rápida em vez de erro no primeiro login).
     */
    @PostConstruct
    void inicializarChave() {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            throw new IllegalStateException("A variável de ambiente JWT_SECRET não foi definida.");
        }
        byte[] bytesChave;
        try {
            bytesChave = Decoders.BASE64.decode(jwtSecret.trim());
        } catch (DecodingException e) {
            // Aceita também um segredo em texto puro, desde que tenha o tamanho mínimo.
            bytesChave = jwtSecret.getBytes(StandardCharsets.UTF_8);
        }
        if (bytesChave.length < TAMANHO_MINIMO_CHAVE_BYTES) {
            throw new IllegalStateException("JWT_SECRET muito curto: são necessários pelo menos "
                    + TAMANHO_MINIMO_CHAVE_BYTES + " bytes (gere com: openssl rand -base64 64).");
        }
        this.secretKey = Keys.hmacShaKeyFor(bytesChave);
    }

    /**
     * Método responsável por gerar um token JWT com base na autenticação do usuário.
     *
     * @param authentication Objeto contendo as informações do usuário autenticado.
     * @return Token JWT gerado.
     */
    public String gerarJwt(Authentication authentication) {
        return gerarJwtDoUsuario((UsuarioDetailsImpl) authentication.getPrincipal());
    }

    /**
     * Gera o token de um usuário.
     *
     * <p>O {@code subject} é o {@code usuarioId} (imutável), não o nome: o nome pode ser trocado e reutilizado
     * por outra conta (VUL-01). A claim {@value #CLAIM_VERSAO_CREDENCIAL} leva a versão da credencial, que muda
     * quando senha, nome, perfil ou situação mudam: tokens antigos deixam de valer (VUL-02).</p>
     */
    public String gerarJwtDoUsuario(UsuarioDetailsImpl usuarioPrincipal) {
        Date agora = Date.from(clock.instant());

        return Jwts.builder()
                .subject(usuarioPrincipal.getUsuarioId().toString()) // ID do usuário (imutável) como "subject"
                .claim(CLAIM_VERSAO_CREDENCIAL, usuarioPrincipal.getVersaoCredencial())
                // Identificador desta sessão (06/12/2026): "Sair" encerra só ela; outros aparelhos e abas seguem.
                .id(UUID.randomUUID().toString())
                .issuedAt(agora) // Define a data de emissão do token
                .expiration(new Date(agora.getTime() + jwtExpirationMs)) // Define a data de expiração do token
                .signWith(getSecretKey()) // Assina o token com a chave secreta
                .compact(); // Retorna o token gerado
    }

    /**
     * Obtém a chave secreta para assinatura do token JWT.
     *
     * @return Instância de SecretKey utilizada para assinar os tokens.
     */
    private SecretKey getSecretKey() {
        return secretKey;
    }

    /**
     * Identidade gravada no token: ID do usuário, versão da credencial, identificador da sessão (claim {@code jti})
     * e quando o token expira. Tokens emitidos antes de 06/12/2026 não têm {@code sessaoId}.
     */
    public record IdentidadeToken(UUID usuarioId, long versaoCredencial, UUID sessaoId, Instant expiraEm) {
        public IdentidadeToken(UUID usuarioId, long versaoCredencial) {
            this(usuarioId, versaoCredencial, null, null);
        }
    }

    /**
     * Lê a identidade de um token válido (assinatura, formato e expiração conferidos).
     * Tokens no formato antigo (subject = nome, sem versão) são recusados: o usuário precisa entrar de novo.
     */
    public Optional<IdentidadeToken> lerIdentidade(String token) {
        return lerClaims(token).flatMap(claims -> {
            Object versao = claims.get(CLAIM_VERSAO_CREDENCIAL);
            if (!(versao instanceof Number numero)) {
                logger.warn("Token JWT recusado: formato antigo, sem versão da credencial.");
                return Optional.empty();
            }
            String subject = claims.getSubject();
            if (subject == null) {
                logger.warn("Token JWT recusado: identificador de usuário ausente.");
                return Optional.empty();
            }
            try {
                UUID sessaoId = claims.getId() == null ? null : UUID.fromString(claims.getId());
                Instant expiraEm = claims.getExpiration() == null ? null : claims.getExpiration().toInstant();
                return Optional.of(new IdentidadeToken(UUID.fromString(subject), numero.longValue(), sessaoId, expiraEm));
            } catch (IllegalArgumentException e) {
                logger.warn("Token JWT recusado: identificador de usuário inválido.");
                return Optional.empty();
            }
        });
    }

    /**
     * Valida um token JWT (assinatura, formato e expiração).
     *
     * @param authToken O token JWT a ser validado.
     * @return {@code true} se o token for válido, {@code false} caso contrário.
     */
    public boolean validacaoJwt(String authToken) {
        return lerClaims(authToken).isPresent();
    }

    // Valida e lê o conteúdo do token; vazio (com o motivo no log) quando o token é recusado.
    private Optional<Claims> lerClaims(String authToken) {
        try {
            return Optional.of(Jwts.parser()
                    .verifyWith(getSecretKey()) // verifica a assinatura e a expiração
                    .clock(() -> Date.from(clock.instant())) // expiração conferida pelo relógio da aplicação
                    .build()// inicia validação
                    .parseSignedClaims(authToken)
                    .getPayload());
        } catch (SignatureException e) {
            logger.warn("Assinatura JWT inválida: {}", e.getMessage());
        } catch (MalformedJwtException e) {
            logger.warn("Token JWT inválido: {}", e.getMessage());
        } catch (ExpiredJwtException e) {
            logger.debug("Token JWT expirado: {}", e.getMessage());
        } catch (UnsupportedJwtException e) {
            logger.warn("O Token JWT não é suportado: {}", e.getMessage());
        } catch (JwtException e) {
            logger.warn("Token JWT recusado: {}", e.getMessage());
        } catch (IllegalArgumentException e) {
            logger.warn("A string de reivindicações do JWT está vazia: {}", e.getMessage());
        }
        return Optional.empty();
    }
}
