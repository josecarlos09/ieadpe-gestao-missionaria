package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;

import Api.Missoes.enums.StatusUsuario;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Geração/validação do JWT com segredo vindo de variável de ambiente (auditoria S3).
 */
class TokenJwtTest {

    private TokenJwt criar(String segredo) {
        var tokenJwt = new TokenJwt();
        ReflectionTestUtils.setField(tokenJwt, "jwtSecret", segredo);
        ReflectionTestUtils.setField(tokenJwt, "jwtExpirationMs", 60_000L);
        tokenJwt.inicializarChave();
        return tokenJwt;
    }

    // Atualizado (VUL-01): o subject deixou de ser o nome ("ana") e passou a ser o usuarioId, com a versão
    // da credencial. A asserção antiga (getUsernameJwt == "ana") descrevia justamente o comportamento vulnerável.
    @Test
    void geraEValidaToken() {
        String segredo = Base64.getEncoder().encodeToString(new byte[64]);
        var tokenJwt = criar(segredo);
        var usuarioId = UUID.randomUUID();
        var principal = new UsuarioDetailsImpl(usuarioId, "ana", "x", PerfilUsuario.AGENTE, StatusUsuario.ATIVO, 7);

        String token = tokenJwt.gerarJwt(new UsernamePasswordAuthenticationToken(principal, null, List.of()));

        assertTrue(tokenJwt.validacaoJwt(token));
        var identidade = tokenJwt.lerIdentidade(token).orElseThrow();
        assertEquals(usuarioId, identidade.usuarioId());
        assertEquals(7, identidade.versaoCredencial());
        assertFalse(tokenJwt.validacaoJwt(token + "x"));
        assertTrue(tokenJwt.lerIdentidade(token + "x").isEmpty());
    }

    @Test
    void subjectEhOIdENaoONome() {
        String segredo = Base64.getEncoder().encodeToString(new byte[64]);
        var tokenJwt = criar(segredo);
        var usuarioId = UUID.randomUUID();
        String token = tokenJwt.gerarJwtDoUsuario(new UsuarioDetailsImpl(usuarioId, "ana", "x", PerfilUsuario.AGENTE, StatusUsuario.ATIVO, 0));

        String subject = Jwts.parser().verifyWith(Keys.hmacShaKeyFor(new byte[64])).build()
                .parseSignedClaims(token).getPayload().getSubject();
        assertEquals(usuarioId.toString(), subject);
    }

    @Test
    void tokenNoFormatoAntigoComNomeESemVersaoEhRecusado() {
        String segredo = Base64.getEncoder().encodeToString(new byte[64]);
        var tokenJwt = criar(segredo);
        // Token assinado com a chave correta, mas no formato anterior (subject = nome, sem a claim "ver").
        String antigo = Jwts.builder().subject("ana").issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(new byte[64])).compact();

        assertTrue(tokenJwt.validacaoJwt(antigo)); // assinatura válida...
        assertTrue(tokenJwt.lerIdentidade(antigo).isEmpty()); // ...mas não identifica ninguém
    }

    @Test
    void tokenComSubjectQueNaoEhUuidEhRecusado() {
        String segredo = Base64.getEncoder().encodeToString(new byte[64]);
        var tokenJwt = criar(segredo);
        String token = Jwts.builder().subject("ana").claim(TokenJwt.CLAIM_VERSAO_CREDENCIAL, 0)
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor(new byte[64])).compact();

        assertTrue(tokenJwt.lerIdentidade(token).isEmpty());
    }

    @Test
    void recusaSegredoCurto() {
        assertThrows(IllegalStateException.class, () -> criar("curto"));
    }

    @Test
    void recusaSegredoAusente() {
        assertThrows(IllegalStateException.class, () -> criar(""));
    }
}
