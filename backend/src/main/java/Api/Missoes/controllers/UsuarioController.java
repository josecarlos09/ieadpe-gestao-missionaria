package Api.Missoes.controllers;

import Api.Missoes.dtos.NovaSenhaRecordDto;
import Api.Missoes.dtos.SenhaRecordDto;
import Api.Missoes.dtos.StatusUsuarioRecordDto;
import Api.Missoes.dtos.UsuarioRecordDto;
import Api.Missoes.dtos.UsuarioResponseDto;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.specifications.SpecificationsTemplate;
import Api.Missoes.validates.GruposValidacao;
import jakarta.validation.Valid;
import jakarta.validation.groups.Default;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.UUID;

/**
 * Usuários. {@code /usuarios/me} serve a qualquer perfil e sempre opera sobre o usuário do token; as demais rotas
 * são administrativas (ver WebSecurityConfigurations). Usuários não são excluídos: são inativados.
 */
@RestController
@RequestMapping("/usuarios")
public class UsuarioController {

    private static final String RECURSO = "usuário";

    private final UsuarioService usuarioService;

    public UsuarioController(UsuarioService usuarioService) {
        this.usuarioService = usuarioService;
    }

    @GetMapping("/me")
    public ResponseEntity<UsuarioResponseDto> meusDados() {
        return ResponseEntity.ok(UsuarioResponseDto.de(usuarioService.buscarAutenticado()));
    }

    @PutMapping("/me/senha")
    public ResponseEntity<Void> alterarPropriaSenha(@RequestBody @Valid SenhaRecordDto dto) {
        usuarioService.alterarPropriaSenha(dto);
        return ResponseEntity.noContent().build();
    }

    @GetMapping
    public ResponseEntity<Page<UsuarioResponseDto>> listar(SpecificationsTemplate.UsuarioSpec filtro,
                                                           @PageableDefault(size = 10, sort = "nome",
                                                                   direction = Sort.Direction.ASC) Pageable pageable) {
        return ResponseEntity.ok(usuarioService.listar(filtro, pageable).map(UsuarioResponseDto::de));
    }

    @GetMapping("/{id}")
    public ResponseEntity<UsuarioResponseDto> buscar(@PathVariable UUID id) {
        var usuario = UsuarioResponseDto.de(usuarioService.buscarPorId(id));
        return VersaoHttp.comEtag(ResponseEntity.ok(), usuario.versao(), usuario);
    }

    @PostMapping
    public ResponseEntity<UsuarioResponseDto> criar(
            @RequestBody @Validated({Default.class, GruposValidacao.Cadastro.class}) UsuarioRecordDto dto) {
        var usuario = UsuarioResponseDto.de(usuarioService.criar(dto));
        var local = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(usuario.id()).toUri();
        return VersaoHttp.comEtag(ResponseEntity.status(HttpStatus.CREATED).location(local), usuario.versao(), usuario);
    }

    @PutMapping("/{id}")
    public ResponseEntity<UsuarioResponseDto> atualizar(@PathVariable UUID id,
                                                        @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                        @RequestBody @Valid UsuarioRecordDto dto) {
        long versao = VersaoHttp.versaoObrigatoria(ifMatch, RECURSO);
        var usuario = UsuarioResponseDto.de(usuarioService.atualizar(id, versao, dto));
        return VersaoHttp.comEtag(ResponseEntity.ok(), usuario.versao(), usuario);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<UsuarioResponseDto> alterarStatus(@PathVariable UUID id,
                                                            @RequestBody @Valid StatusUsuarioRecordDto dto) {
        var usuario = UsuarioResponseDto.de(usuarioService.alterarStatus(id, dto));
        return VersaoHttp.comEtag(ResponseEntity.ok(), usuario.versao(), usuario);
    }

    @PutMapping("/{id}/senha")
    public ResponseEntity<Void> redefinirSenha(@PathVariable UUID id, @RequestBody @Valid NovaSenhaRecordDto dto) {
        usuarioService.redefinirSenha(id, dto);
        return ResponseEntity.noContent().build();
    }
}
