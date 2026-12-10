package Api.Missoes.controllers;

import Api.Missoes.dtos.AcessoAgenteRecordDto;
import Api.Missoes.dtos.AgenteRecordDto;
import Api.Missoes.dtos.AgenteResponseDto;
import Api.Missoes.dtos.SituacaoAgenteRecordDto;
import Api.Missoes.services.AgenteService;
import Api.Missoes.specifications.SpecificationsTemplate;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.UUID;

/** Agentes missionários (somente perfis administrativos; ver WebSecurityConfigurations). */
@RestController
@RequestMapping("/agentes")
public class AgenteController {

    private static final String RECURSO = "agente";

    private final AgenteService servico;

    public AgenteController(AgenteService servico) {
        this.servico = servico;
    }

    @GetMapping
    public ResponseEntity<Page<AgenteResponseDto>> listar(SpecificationsTemplate.AgenteSpec filtro,
                                                          @RequestParam(required = false) Boolean comTalao,
                                                          @PageableDefault(size = 10, sort = "nome",
                                                                  direction = Sort.Direction.ASC) Pageable pageable) {
        var spec = SpecificationsTemplate.comTalao(comTalao).and(filtro);
        return ResponseEntity.ok(servico.listar(spec, pageable).map(AgenteResponseDto::de));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AgenteResponseDto> buscar(@PathVariable UUID id) {
        var dto = AgenteResponseDto.de(servico.buscarPorId(id));
        return VersaoHttp.comEtag(ResponseEntity.ok(), dto.versao(), dto);
    }

    @PostMapping
    public ResponseEntity<AgenteResponseDto> criar(@RequestBody @Valid AgenteRecordDto dto) {
        var criado = AgenteResponseDto.de(servico.criar(dto));
        var local = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(criado.id()).toUri();
        return VersaoHttp.comEtag(ResponseEntity.status(HttpStatus.CREATED).location(local), criado.versao(), criado);
    }

    @PutMapping("/{id}")
    public ResponseEntity<AgenteResponseDto> atualizar(@PathVariable UUID id,
                                                       @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                       @RequestBody @Valid AgenteRecordDto dto) {
        long versao = VersaoHttp.versaoObrigatoria(ifMatch, RECURSO);
        var atualizado = AgenteResponseDto.de(servico.atualizar(id, versao, dto));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PatchMapping("/{id}/situacao")
    public ResponseEntity<AgenteResponseDto> alterarSituacao(@PathVariable UUID id,
                                                             @RequestBody @Valid SituacaoAgenteRecordDto dto) {
        var atualizado = AgenteResponseDto.de(servico.alterarSituacao(id, dto.situacao()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PostMapping("/{id}/acesso")
    public ResponseEntity<AgenteResponseDto> criarAcesso(@PathVariable UUID id,
                                                         @RequestBody @Valid AcessoAgenteRecordDto dto) {
        var atualizado = AgenteResponseDto.de(servico.criarAcesso(id, dto));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        servico.excluir(id);
        return ResponseEntity.noContent().build();
    }
}
