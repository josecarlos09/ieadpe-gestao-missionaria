package Api.Missoes.controllers;

import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.dtos.UsuarioResponseDto;
import Api.Missoes.services.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Usuários. {@code /usuarios/me} serve a qualquer perfil e sempre opera sobre o usuário do token; as demais rotas
 * são administrativas.
 */
@RestController
@RequestMapping("/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @GetMapping("/me")
    public ResponseEntity<UsuarioResponseDto> meusDados() {
        return ResponseEntity.ok(UsuarioResponseDto.de(usuarioService.buscarAutenticado()));
    }

    @PutMapping("/me/senha")
    public ResponseEntity<Void> alterarPropriaSenha(@RequestBody @Valid SenhaRecordDto dto) {
        usuarioService.alterarPropriaSenha(dto);
        return ResponseEntity.noContent().build();
    }
}
