package Api.Missoes.controllers;

import Api.Missoes.dtos.AtivoRecordDto;
import Api.Missoes.dtos.CadastroApoioResponseDto;
import Api.Missoes.models.CadastroApoioModel;
import Api.Missoes.services.CadastroApoioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.UUID;

/**
 * Rotas comuns de áreas e congregações (buscar, ativar/inativar, excluir). Listagem, cadastro e edição ficam em
 * cada subclasse: o filtro e o corpo de cada uma são diferentes.
 */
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

    @PatchMapping("/{id}/ativo")
    public ResponseEntity<CadastroApoioResponseDto> alterarAtivo(@PathVariable UUID id,
                                                                 @RequestBody @Valid AtivoRecordDto dto) {
        var atualizado = CadastroApoioResponseDto.de(servico.alterarAtivo(id, dto.ativo()));
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }

    /** 204; 409 se o registro estiver em uso (a mensagem diz por quem e sugere inativar). */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> excluir(@PathVariable UUID id) {
        servico.excluir(id);
        return ResponseEntity.noContent().build();
    }

    protected long versaoObrigatoria(String ifMatch) {
        return VersaoHttp.versaoObrigatoria(ifMatch, recurso);
    }

    protected ResponseEntity<CadastroApoioResponseDto> criado(CadastroApoioResponseDto criado) {
        var local = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(criado.id()).toUri();
        return VersaoHttp.comEtag(ResponseEntity.status(HttpStatus.CREATED).location(local), criado.versao(), criado);
    }

    protected ResponseEntity<CadastroApoioResponseDto> atualizado(CadastroApoioResponseDto atualizado) {
        return VersaoHttp.comEtag(ResponseEntity.ok(), atualizado.versao(), atualizado);
    }
}
