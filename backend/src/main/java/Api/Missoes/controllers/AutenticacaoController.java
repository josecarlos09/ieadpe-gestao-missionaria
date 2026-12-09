package Api.Missoes.controllers;

import Api.Missoes.configs.security.LimiteTentativasLogin;
import Api.Missoes.configs.security.TokenJwt;
import Api.Missoes.configs.security.UsuarioDetailsImpl;
import Api.Missoes.dtos.JwtRecordDto;
import Api.Missoes.dtos.LoginRecordDto;
import Api.Missoes.dtos.UsuarioResponseDto;
import Api.Missoes.services.UsuarioService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Entrada e saída do sistema. O login aceita o usuário sem diferenciar maiúsculas e ignora espaços nas pontas; a
 * mensagem de erro é a mesma para usuário inexistente e senha errada. Falhas seguidas bloqueiam temporariamente a
 * origem e a conta (HTTP 429 com Retry-After).
 */
@RestController
@RequestMapping("/autenticacao")
public class AutenticacaoController {

    private final AuthenticationManager authenticationManager;
    private final TokenJwt tokenJwt;
    private final UsuarioService usuarioService;
    private final LimiteTentativasLogin limiteTentativas;
    private final long expiraEmSegundos;

    public AutenticacaoController(AuthenticationManager authenticationManager, TokenJwt tokenJwt,
                                  UsuarioService usuarioService, LimiteTentativasLogin limiteTentativas,
                                  @Value("${autorizacao.jwtExpirationMs}") long jwtExpirationMs) {
        this.authenticationManager = authenticationManager;
        this.limiteTentativas = limiteTentativas;
        this.tokenJwt = tokenJwt;
        this.usuarioService = usuarioService;
        this.expiraEmSegundos = jwtExpirationMs / 1000;
    }

    @PostMapping("/login")
    public ResponseEntity<JwtRecordDto> entrar(@RequestBody @Valid LoginRecordDto dto, HttpServletRequest request) {
        String login = dto.login().strip();
        String ip = request.getRemoteAddr();
        // Origem ou conta bloqueada recebe 429 sem que a senha seja conferida.
        limiteTentativas.verificar(ip, login);
        Authentication autenticacao;
        try {
            autenticacao = authenticationManager.authenticate(new UsernamePasswordAuthenticationToken(login, dto.senha()));
        } catch (BadCredentialsException e) {
            limiteTentativas.registrarFalha(ip, login);
            throw e;
        }
        limiteTentativas.registrarSucesso(ip, login);
        UsuarioDetailsImpl principal = (UsuarioDetailsImpl) autenticacao.getPrincipal();
        String token = tokenJwt.gerarJwtDoUsuario(principal);
        var usuario = UsuarioResponseDto.de(usuarioService.buscarPorId(principal.getUsuarioId()));
        return ResponseEntity.ok(new JwtRecordDto(token, expiraEmSegundos, usuario));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> sair(HttpServletRequest request) {
        String cabecalho = request.getHeader("Authorization");
        TokenJwt.IdentidadeToken identidade = null;
        if (cabecalho != null && cabecalho.startsWith("Bearer ")) {
            identidade = tokenJwt.lerIdentidade(cabecalho.substring(7)).orElse(null);
        }
        usuarioService.encerrarSessao(identidade);
        return ResponseEntity.noContent().build();
    }
}
