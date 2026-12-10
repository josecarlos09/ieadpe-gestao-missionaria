package Api.Missoes.controllers;

import Api.Missoes.dtos.AtivoRecordDto;
import Api.Missoes.dtos.CadastroApoioRecordDto;
import Api.Missoes.dtos.CadastroApoioResponseDto;
import Api.Missoes.models.CadastroApoioModel;
import Api.Missoes.services.CadastroApoioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.UUID;

/** Rotas comuns de áreas e congregações; a listagem fica em cada subclasse por causa do filtro tipado. */
abstract class CadastroApoioControllerBase<T extends CadastroApoioModel> {

    private final CadastroApoioService<T> servico;
    private final String recurso;

    CadastroApoioControllerBase(CadastroApoioService<T> servico, String recurso) {
        this.servico = servico;
        this.recurso = recurso;
    }

    protected CadastroApoioService<T> servico() {
        return servico;
    }

    @GetMapping("/{id}")
    public ResponseEntity<CadastroApoioResponseDto> buscar(@PathVariable UUID id) {
        var dto = CadastroApoioResponseDto.de(servico.buscarPorId(id));
        return VersaoHttp.comEtag(ResponseEntity.ok(), dto.versao(), dto);
    }

    @PostMapping
    public ResponseEntity<CadastroApoioResponseDto> criar(@RequestBody @Valid CadastroApoioRecordDto dto) {
        var criado = CadastroApoioResponseDto.de(servico.criar(dto.nome()));
        var local = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(criado.id()).toUri();
        return VersaoHttp.comEtag(ResponseEntity.status(HttpStatus.CREATED).location(local), criado.versao(), criado);
    }

    @PutMapping("/{id}")
    public ResponseEntity<CadastroApoioResponseDto> atualizar(@PathVariable UUID id,
                                                              @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                              @RequestBody @Valid CadastroApoioRecordDto dto) {
        long versao = VersaoHttp.versaoObrigatoria(ifMatch, recurso);
        var atualizado = CadastroApoioResponseDto.de(servico.atualizar(id, versao, dto.nome()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    @PatchMapping("/{id}/ativo")
    public ResponseEntity<CadastroApoioResponseDto> alterarAtivo(@PathVariable UUID id,
                                                                 @RequestBody @Valid AtivoRecordDto dto) {
        var atualizado = CadastroApoioResponseDto.de(servico.alterarAtivo(id, dto.ativo()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }
}
