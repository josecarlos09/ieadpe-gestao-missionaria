package Api.Missoes.configs.security;

import Api.Missoes.enums.PerfilUsuario;

import Api.Missoes.enums.StatusUsuario;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/**
 * VUL-01/VUL-02: o filtro identifica o usuário pelo ID do token e recusa tokens com versão de credencial antiga.
 */
class AutenticacaoJwtFilterTest {

    TokenJwt tokenJwt;
    UsuarioDetailsServiceImpl detailsService;
    SessoesEncerradas sessoesEncerradas;
    AutenticacaoJwtFilter filtro;
    final UUID usuarioId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        tokenJwt = mock(TokenJwt.class);
        detailsService = mock(UsuarioDetailsServiceImpl.class);
        sessoesEncerradas = mock(SessoesEncerradas.class);
        filtro = new AutenticacaoJwtFilter(tokenJwt, detailsService, new tools.jackson.databind.ObjectMapper(),
                sessoesEncerradas);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void limpar() {
        SecurityContextHolder.clearContext();
    }

    private void executar(String token) throws Exception {
        var request = new MockHttpServletRequest("GET", "/usuarios");
        request.addHeader("Authorization", "Bearer " + token);
        filtro.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
    }

    private UsuarioDetailsImpl usuario(StatusUsuario status, long versao) {
        return new UsuarioDetailsImpl(usuarioId, "agente1", null, PerfilUsuario.AGENTE, status, versao);
    }

    @Test
    void tokenComVersaoAtualAutentica() throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 3)));
        when(detailsService.loadUserById(usuarioId)).thenReturn(usuario(StatusUsuario.ATIVO, 3));

        executar("t");

        var autenticacao = SecurityContextHolder.getContext().getAuthentication();
        assertNotNull(autenticacao);
        assertEquals(usuarioId, ((UsuarioDetailsImpl) autenticacao.getPrincipal()).getUsuarioId());
        // O usuário é carregado pelo ID: nunca pelo nome.
        verify(detailsService, never()).loadUserByUsername(any());
    }

    @Test
    void sessaoEncerradaNaoAutenticaMasOutraSessaoDoMesmoUsuarioSim() throws Exception {
        // Decisão do dono (06/12/2026): o mesmo login pode estar em vários aparelhos e abas; "Sair" encerra só um.
        UUID encerrada = UUID.randomUUID();
        UUID outra = UUID.randomUUID();
        var expira = java.time.Instant.now().plusSeconds(3600);
        when(tokenJwt.lerIdentidade("saiu")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 3, encerrada, expira)));
        when(tokenJwt.lerIdentidade("outro")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 3, outra, expira)));
        when(detailsService.loadUserById(usuarioId)).thenReturn(usuario(StatusUsuario.ATIVO, 3));
        when(sessoesEncerradas.encerrada(encerrada)).thenReturn(true);

        executar("saiu");
        assertNull(SecurityContextHolder.getContext().getAuthentication());

        executar("outro");
        assertNotNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void tokenEmitidoAntesDaTrocaDeSenhaNaoAutentica() throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 3)));
        when(detailsService.loadUserById(usuarioId)).thenReturn(usuario(StatusUsuario.ATIVO, 4));

        executar("t");

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void tokenDeUsuarioExcluidoNaoAutentica() throws Exception {
        // Cenário A-01: a conta foi excluída/renomeada e o nome reaproveitado por outra; o ID antigo não existe mais.
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 0)));
        when(detailsService.loadUserById(usuarioId)).thenThrow(new UsernameNotFoundException("x"));

        executar("t");

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void usuarioInativoNaoAutentica() throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 0)));
        when(detailsService.loadUserById(usuarioId)).thenReturn(usuario(StatusUsuario.INATIVO, 0));

        executar("t");

        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void tokenInvalidoOuNoFormatoAntigoNaoAutentica() throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.empty());

        executar("t");

        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verifyNoInteractions(detailsService);
    }

    private MockHttpServletResponse executarComResposta(String token, MockFilterChain cadeia) throws Exception {
        var request = new MockHttpServletRequest("GET", "/usuarios");
        request.addHeader("Authorization", "Bearer " + token);
        var response = new MockHttpServletResponse();
        filtro.doFilter(request, response, cadeia);
        return response;
    }

    // BD-02: banco fora do ar / conexão derrubada / pool sem conexão livre ao verificar o token → 503, não 401.
    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.MethodSource("falhasDoBanco")
    void falhaDoBancoAoVerificarOTokenResponde503ENaoSegue(RuntimeException falha) throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 0)));
        when(detailsService.loadUserById(usuarioId)).thenThrow(falha);
        var cadeia = new MockFilterChain();

        var response = executarComResposta("t", cadeia);

        assertEquals(503, response.getStatus());
        assertEquals("5", response.getHeader("Retry-After"));
        assertTrue(response.getContentAsString(java.nio.charset.StandardCharsets.UTF_8)
                .contains("\"codigoErro\":503"), response.getContentAsString());
        assertNull(cadeia.getRequest(), "a requisição não segue para o controller");
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    static java.util.stream.Stream<RuntimeException> falhasDoBanco() {
        return java.util.stream.Stream.of(
                // pool sem conexão livre (connection-timeout do Hikari)
                new org.springframework.transaction.CannotCreateTransactionException("x",
                        new java.sql.SQLTransientConnectionException("HikariPool-1 - Connection is not available")),
                // banco fora do ar
                new org.springframework.dao.DataAccessResourceFailureException("x",
                        new java.sql.SQLException("Connection refused", "08001")),
                // conexão derrubada no meio da consulta
                new org.springframework.orm.jpa.JpaSystemException(new RuntimeException("x",
                        new java.sql.SQLException("terminating connection due to administrator command", "57P01"))),
                // comando cancelado pelo statement_timeout
                new org.springframework.dao.QueryTimeoutException("x"));
    }

    @Test
    void erroInesperadoAoVerificarOTokenResponde500ENaoVira401() throws Exception {
        when(tokenJwt.lerIdentidade("t")).thenReturn(Optional.of(new TokenJwt.IdentidadeToken(usuarioId, 0)));
        when(detailsService.loadUserById(usuarioId)).thenThrow(new IllegalStateException("bug"));
        var cadeia = new MockFilterChain();

        var response = executarComResposta("t", cadeia);

        assertEquals(500, response.getStatus());
        assertNull(cadeia.getRequest());
    }

    @Test
    void semTokenNaoConsultaOBancoESegue() throws Exception {
        var cadeia = new MockFilterChain();
        filtro.doFilter(new MockHttpServletRequest("GET", "/usuarios"), new MockHttpServletResponse(), cadeia);
        assertNotNull(cadeia.getRequest());
        verifyNoInteractions(detailsService);
    }
}
