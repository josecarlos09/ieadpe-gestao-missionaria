package Api.Missoes.controllers;

import Api.Missoes.dtos.PainelResponseDto;
import Api.Missoes.services.PainelService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/** Painel consolidado (perfis administrativos). */
@RestController
@RequestMapping("/painel")
public class PainelController {

    private final PainelService servico;

    public PainelController(PainelService servico) {
        this.servico = servico;
    }

    @GetMapping
    public ResponseEntity<PainelResponseDto> carregar(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(required = false) UUID areaId, @RequestParam(required = false) UUID congregacaoId) {
        return ResponseEntity.ok(servico.carregar(desde, ate, areaId, congregacaoId));
    }
}
