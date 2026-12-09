package Api.Missoes.controllers;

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
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Entrada e saída do sistema. O login aceita o usuário sem diferenciar maiúsculas e ignora espaços nas pontas; a
 * mensagem de erro é a mesma para usuário inexistente e senha errada.
 */
@RestController
@RequestMapping("/autenticacao")
public class AutenticacaoController {

    private final AuthenticationManager authenticationManager;
    private final TokenJwt tokenJwt;
    private final UsuarioService usuarioService;
    private final long expiraEmSegundos;

    public AutenticacaoController(AuthenticationManager authenticationManager, TokenJwt tokenJwt,
                                  UsuarioService usuarioService,
                                  @Value("${autorizacao.jwtExpirationMs}") long jwtExpirationMs) {
        this.authenticationManager = authenticationManager;
        this.tokenJwt = tokenJwt;
        this.usuarioService = usuarioService;
        this.expiraEmSegundos = jwtExpirationMs / 1000;
    }

    @PostMapping("/login")
    public ResponseEntity<JwtRecordDto> entrar(@RequestBody @Valid LoginRecordDto dto) {
        Authentication autenticacao = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(dto.login().strip(), dto.senha()));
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
