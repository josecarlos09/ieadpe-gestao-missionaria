package Api.Missoes.controllers;

import Api.Missoes.dtos.AuditoriaResponseDto;
import Api.Missoes.models.AuditoriaModel;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.specifications.SpecificationsTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;

/**
 * Consulta da trilha de auditoria (somente leitura, perfis administrativos). O período {@code desde}/{@code ate} é
 * inclusivo, em datas do fuso da aplicação, e limitado a {@code aplicacao.relatorios.periodo-maximo-dias}.
 */
@RestController
@RequestMapping("/auditoria")
public class AuditoriaController {

    private final AuditoriaService auditoriaService;
    private final Clock clock;
    private final int periodoMaximoDias;

    public AuditoriaController(AuditoriaService auditoriaService, Clock clock,
                               @Value("${aplicacao.relatorios.periodo-maximo-dias:366}") int periodoMaximoDias) {
        this.auditoriaService = auditoriaService;
        this.clock = clock;
        this.periodoMaximoDias = periodoMaximoDias;
    }

    @GetMapping
    public ResponseEntity<Page<AuditoriaResponseDto>> listar(
            SpecificationsTemplate.AuditoriaSpec spec,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate ate,
            @PageableDefault(size = 20, sort = "dataHora", direction = Sort.Direction.DESC) Pageable pageable) {
        if (desde != null && ate != null) {
            if (ate.isBefore(desde)) {
                throw new IllegalArgumentException("A data final (" + ate + ") não pode ser anterior à inicial (" + desde + ").");
            }
            if (ChronoUnit.DAYS.between(desde, ate) + 1 > periodoMaximoDias) {
                throw new IllegalArgumentException("O período pode ter no máximo " + periodoMaximoDias + " dias.");
            }
        }
        Specification<AuditoriaModel> filtro = spec == null ? Specification.unrestricted() : spec;
        if (desde != null) {
            OffsetDateTime inicio = desde.atStartOfDay(clock.getZone()).toOffsetDateTime();
            filtro = filtro.and((raiz, consulta, cb) -> cb.greaterThanOrEqualTo(raiz.get("dataHora"), inicio));
        }
        if (ate != null) {
            OffsetDateTime fim = ate.plusDays(1).atStartOfDay(clock.getZone()).toOffsetDateTime();
            filtro = filtro.and((raiz, consulta, cb) -> cb.lessThan(raiz.get("dataHora"), fim));
        }
        return ResponseEntity.ok(auditoriaService.listar(filtro, pageable).map(AuditoriaResponseDto::de));
    }
}
