package Api.Missoes.controllers;

import Api.Missoes.dtos.RecuperacaoRecordDto;
import Api.Missoes.dtos.RedefinicaoRecordDto;
import Api.Missoes.services.RecuperacaoSenhaService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/** Recuperação de senha por e-mail (rotas públicas). */
@RestController
@RequestMapping("/autenticacao/recuperacao")
public class RecuperacaoSenhaController {

    private final RecuperacaoSenhaService servico;

    public RecuperacaoSenhaController(RecuperacaoSenhaService servico) {
        this.servico = servico;
    }

    @GetMapping("/disponivel")
    public ResponseEntity<Map<String, Boolean>> disponivel() {
        return ResponseEntity.ok(Map.of("habilitado", servico.disponivel()));
    }

    @PostMapping
    public ResponseEntity<Void> solicitar(@RequestBody @Valid RecuperacaoRecordDto dto, HttpServletRequest request) {
        servico.solicitar(dto.identificador(), request.getRemoteAddr());
        return ResponseEntity.accepted().build();
    }

    @PostMapping("/redefinir")
    public ResponseEntity<Void> redefinir(@RequestBody @Valid RedefinicaoRecordDto dto, HttpServletRequest request) {
        servico.redefinir(dto.token(), dto.novaSenha(), request.getRemoteAddr());
        return ResponseEntity.noContent().build();
    }
}
