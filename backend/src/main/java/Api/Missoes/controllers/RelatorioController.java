package Api.Missoes.controllers;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.enums.TipoRelatorio;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.services.RelatorioService;
import Api.Missoes.services.RelatorioService.Filtros;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

/** Relatórios (perfis administrativos): JSON para a tela; PDF e Excel em /arquivo. */
@RestController
@RequestMapping("/relatorios")
public class RelatorioController {

    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final RelatorioService servico;

    public RelatorioController(RelatorioService servico) {
        this.servico = servico;
    }

    private static TipoRelatorio tipo(String identificador) {
        return TipoRelatorio.de(identificador).orElseThrow(() -> new NotFoundException("Relatório não encontrado."));
    }

    @GetMapping("/{tipo}")
    public ResponseEntity<RelatorioDto> gerar(
            @PathVariable String tipo,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(required = false) UUID areaId, @RequestParam(required = false) UUID congregacaoId,
            @RequestParam(required = false) UUID agenteId, @RequestParam(required = false) String talao) {
        return ResponseEntity.ok(servico.gerar(tipo(tipo),
                new Filtros(desde, ate, areaId, congregacaoId, agenteId, talao)));
    }

    @GetMapping("/{tipo}/arquivo")
    public ResponseEntity<byte[]> arquivo(
            @PathVariable String tipo, @RequestParam(defaultValue = "pdf") String formato,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(required = false) UUID areaId, @RequestParam(required = false) UUID congregacaoId,
            @RequestParam(required = false) UUID agenteId, @RequestParam(required = false) String talao) {
        var arquivo = servico.arquivo(tipo(tipo), new Filtros(desde, ate, areaId, congregacaoId, agenteId, talao),
                formato);
        return ArquivoHttp.anexo(arquivo, "xlsx".equals(formato) ? XLSX : MediaType.APPLICATION_PDF);
    }
}
