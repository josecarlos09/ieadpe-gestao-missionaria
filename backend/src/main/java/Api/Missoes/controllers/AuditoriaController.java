package Api.Missoes.controllers;

import Api.Missoes.dtos.AuditoriaDetalheDto;
import Api.Missoes.dtos.PaginaAuditoriaDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;
import Api.Missoes.services.AuditoriaConsultaService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/**
 * Histórico de operações (somente leitura, perfis administrativos). A lista traz só o resumo de cada operação; o que
 * mudou vem de {@code GET /auditoria/{id}}, sob demanda. O período {@code desde}/{@code ate} é inclusivo, em datas do
 * fuso da aplicação, e limitado a {@code aplicacao.relatorios.periodo-maximo-dias}.
 */
@RestController
@RequestMapping("/auditoria")
public class AuditoriaController {

    private final AuditoriaConsultaService consulta;

    public AuditoriaController(AuditoriaConsultaService consulta) {
        this.consulta = consulta;
    }

    @GetMapping
    public ResponseEntity<PaginaAuditoriaDto> listar(
            @RequestParam(required = false) String usuarioLogin,
            @RequestParam(required = false) OperacaoAuditoria operacao,
            @RequestParam(required = false) ResultadoAuditoria resultado,
            @RequestParam(required = false) String entidade,
            @RequestParam(required = false) String registroId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "dataHora,desc") String sort) {
        var filtro = new AuditoriaConsultaService.Filtro(usuarioLogin, operacao, resultado, entidade, registroId,
                desde, ate);
        // A única ordenação é a data e hora; "dataHora,asc" inverte (mais antigas primeiro).
        boolean crescente = sort.toLowerCase(java.util.Locale.ROOT).endsWith(",asc");
        return ResponseEntity.ok(consulta.listar(filtro, page, size, crescente));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AuditoriaDetalheDto> detalhar(@PathVariable UUID id) {
        return ResponseEntity.ok(consulta.detalhar(id));
    }
}
