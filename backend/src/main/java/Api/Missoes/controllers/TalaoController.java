package Api.Missoes.controllers;

import Api.Missoes.dtos.*;
import Api.Missoes.services.TalaoService;
import Api.Missoes.specifications.SpecificationsTemplate;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import Api.Missoes.services.ExtratoTalaoService;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.List;
import java.util.UUID;

/** Talões e suas entregas a agentes (somente perfis administrativos). */
@RestController
@RequestMapping("/taloes")
public class TalaoController {

    private static final String RECURSO = "talão";

    private final TalaoService servico;

    private final ExtratoTalaoService extratos;

    public TalaoController(TalaoService servico, ExtratoTalaoService extratos) {
        this.servico = servico;
        this.extratos = extratos;
    }

    @GetMapping
    public ResponseEntity<Page<TalaoResponseDto>> listar(SpecificationsTemplate.TalaoSpec filtro,
                                                         @PageableDefault(size = 10, sort = "numero",
                                                                 direction = Sort.Direction.ASC) Pageable pageable) {
        return ResponseEntity.ok(servico.listar(filtro, pageable).map(TalaoResponseDto::de));
    }

    @GetMapping("/{id}")
    public ResponseEntity<TalaoResponseDto> buscar(@PathVariable UUID id) {
        var dto = TalaoResponseDto.de(servico.buscarPorId(id));
        return VersaoHttp.comEtag(ResponseEntity.ok(), dto.versao(), dto);
    }

    @PostMapping
    public ResponseEntity<TalaoResponseDto> criar(@RequestBody @Valid TalaoRecordDto dto) {
        var criado = TalaoResponseDto.de(servico.criar(dto));
        var local = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(criado.id()).toUri();
        return VersaoHttp.comEtag(ResponseEntity.status(HttpStatus.CREATED).location(local), criado.versao(), criado);
    }

    @PutMapping("/{id}")
    public ResponseEntity<TalaoResponseDto> atualizar(@PathVariable UUID id,
                                                      @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                      @RequestBody @Valid TalaoRecordDto dto) {
        long versao = VersaoHttp.versaoObrigatoria(ifMatch, RECURSO);
        var atualizado = TalaoResponseDto.de(servico.atualizar(id, versao, dto));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PatchMapping("/{id}/ativo")
    public ResponseEntity<TalaoResponseDto> alterarAtivo(@PathVariable UUID id, @RequestBody @Valid AtivoRecordDto dto) {
        var atualizado = TalaoResponseDto.de(servico.alterarAtivo(id, dto.ativo()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PostMapping("/{id}/associacao")
    public ResponseEntity<TalaoResponseDto> associar(@PathVariable UUID id,
                                                     @RequestBody @Valid AssociarTalaoRecordDto dto) {
        var atualizado = TalaoResponseDto.de(servico.associar(id, dto.agenteId(), dto.transferencia()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PostMapping("/{id}/associacao/encerrar")
    public ResponseEntity<TalaoResponseDto> encerrar(@PathVariable UUID id,
                                                     @RequestBody @Valid EncerrarAssociacaoRecordDto dto) {
        var atualizado = TalaoResponseDto.de(servico.encerrarAssociacao(id, dto.motivo()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @GetMapping("/{id}/associacoes")
    public ResponseEntity<List<AssociacaoResponseDto>> associacoes(@PathVariable UUID id) {
        return ResponseEntity.ok(servico.historico(id).stream().map(AssociacaoResponseDto::de).toList());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        servico.excluir(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping(value = "/{id}/extrato.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> extrato(@PathVariable UUID id) {
        return ArquivoHttp.anexo(extratos.extrato(id), MediaType.APPLICATION_PDF);
    }
}
