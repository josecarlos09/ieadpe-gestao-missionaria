package Api.Missoes.controllers;

import Api.Missoes.dtos.*;
import Api.Missoes.services.PrestacaoService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Prestação de contas (perfis administrativos). */
@RestController
@RequestMapping("/prestacoes")
public class PrestacaoController {

    private final PrestacaoService servico;

    public PrestacaoController(PrestacaoService servico) {
        this.servico = servico;
    }

    static FiltroPrestacoes filtro(UUID agenteId, UUID talaoId, UUID areaId, UUID congregacaoId, LocalDate desde,
                                   LocalDate ate, Boolean estornada) {
        return new FiltroPrestacoes(agenteId, talaoId, areaId, congregacaoId, desde, ate, estornada);
    }

    @GetMapping
    public ResponseEntity<Page<PrestacaoResponseDto>> listar(
            @RequestParam(required = false) UUID agenteId, @RequestParam(required = false) UUID talaoId,
            @RequestParam(required = false) UUID areaId, @RequestParam(required = false) UUID congregacaoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(required = false) Boolean estornada,
            @PageableDefault(size = 20, sort = {"dataPrestacao", "registradoEm"}, direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ResponseEntity.ok(servico.listar(filtro(agenteId, talaoId, areaId, congregacaoId, desde, ate, estornada),
                pageable).map(PrestacaoResponseDto::de));
    }

    @GetMapping("/total")
    public ResponseEntity<TotalPrestacoesResponseDto> total(
            @RequestParam(required = false) UUID agenteId, @RequestParam(required = false) UUID talaoId,
            @RequestParam(required = false) UUID areaId, @RequestParam(required = false) UUID congregacaoId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate) {
        return ResponseEntity.ok(servico.total(filtro(agenteId, talaoId, areaId, congregacaoId, desde, ate, null)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PrestacaoResponseDto> buscar(@PathVariable UUID id) {
        return ResponseEntity.ok(PrestacaoResponseDto.de(servico.buscarPorId(id)));
    }

    @PostMapping
    public ResponseEntity<List<PrestacaoResponseDto>> registrar(@RequestBody @Valid RegistrarPrestacaoRecordDto dto) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(servico.registrar(dto).stream().map(PrestacaoResponseDto::de).toList());
    }

    @PostMapping("/{id}/estorno")
    public ResponseEntity<PrestacaoResponseDto> estornar(@PathVariable UUID id, @RequestBody @Valid EstornoRecordDto dto) {
        return ResponseEntity.ok(PrestacaoResponseDto.de(servico.estornar(id, dto.motivo())));
    }
}
