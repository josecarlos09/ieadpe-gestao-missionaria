package Api.Missoes.controllers;

import Api.Missoes.dtos.EnviarRelatorioRecordDto;
import Api.Missoes.dtos.EnvioEmailResponseDto;
import Api.Missoes.services.EmailService;
import Api.Missoes.services.EnvioEmailService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/** Relatórios por e-mail (perfis administrativos). */
@RestController
@RequestMapping("/emails")
public class EmailController {

    private final EnvioEmailService envios;
    private final EmailService email;

    public EmailController(EnvioEmailService envios, EmailService email) {
        this.envios = envios;
        this.email = email;
    }

    @GetMapping("/configuracao")
    public ResponseEntity<Map<String, Boolean>> configuracao() {
        return ResponseEntity.ok(Map.of("habilitado", email.habilitado()));
    }

    @PostMapping
    public ResponseEntity<EnvioEmailResponseDto> enviar(@RequestBody @Valid EnviarRelatorioRecordDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED).body(envios.enviar(dto));
    }

    @PostMapping("/{id}/reenvio")
    public ResponseEntity<EnvioEmailResponseDto> reenviar(@PathVariable UUID id) {
        return ResponseEntity.status(HttpStatus.CREATED).body(envios.reenviar(id));
    }

    @GetMapping
    public ResponseEntity<Page<EnvioEmailResponseDto>> listar(@RequestParam(required = false) String situacao,
                                                              @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(envios.listar(situacao, pageable));
    }
}
