package Api.Missoes.controllers;

import Api.Missoes.dtos.ConfirmacaoImportacaoRecordDto;
import Api.Missoes.dtos.ImportacaoLinhaResponseDto;
import Api.Missoes.dtos.ImportacaoResponseDto;
import Api.Missoes.dtos.PreviaImportacaoRecordDto;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.importacao.CamposImportacao;
import Api.Missoes.importacao.ModeloPlanilha;
import Api.Missoes.services.ImportacaoService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Locale;
import java.util.UUID;

/** Importação de planilhas (perfis administrativos). */
@RestController
@RequestMapping("/importacoes")
public class ImportacaoController {

    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final ImportacaoService servico;

    public ImportacaoController(ImportacaoService servico) {
        this.servico = servico;
    }

    @GetMapping("/modelo/{tipo}")
    public ResponseEntity<byte[]> modelo(@PathVariable String tipo) {
        String t = tipo.toUpperCase(Locale.ROOT);
        if (!CamposImportacao.tipoValido(t)) throw new NotFoundException("Tipo de importação desconhecido.");
        return ArquivoHttp.anexo("modelo-" + t.toLowerCase(Locale.ROOT) + ".xlsx", ModeloPlanilha.gerar(t), XLSX);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ImportacaoResponseDto> enviar(@RequestParam String tipo,
                                                        @RequestParam MultipartFile arquivo) throws IOException {
        if (arquivo.isEmpty()) throw new RegraNegocioException("Escolha um arquivo.");
        return ResponseEntity.status(HttpStatus.CREATED).body(
                servico.enviar(tipo.toUpperCase(Locale.ROOT), arquivo.getOriginalFilename(), arquivo.getBytes()));
    }

    @PostMapping("/{id}/previa")
    public ResponseEntity<ImportacaoResponseDto> previa(@PathVariable UUID id,
                                                        @RequestBody @Valid PreviaImportacaoRecordDto dto) {
        return ResponseEntity.ok(servico.previa(id, dto.mapeamento()));
    }

    @PostMapping("/{id}/confirmacao")
    public ResponseEntity<ImportacaoResponseDto> confirmar(
            @PathVariable UUID id, @RequestBody(required = false) ConfirmacaoImportacaoRecordDto dto) {
        return ResponseEntity.ok(servico.confirmar(id, dto != null && Boolean.TRUE.equals(dto.confirmarRepeticao())));
    }

    @PostMapping("/{id}/descarte")
    public ResponseEntity<ImportacaoResponseDto> descartar(@PathVariable UUID id) {
        return ResponseEntity.ok(servico.descartar(id));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ImportacaoResponseDto> buscar(@PathVariable UUID id) {
        return ResponseEntity.ok(servico.buscar(id));
    }

    @GetMapping("/{id}/linhas")
    public ResponseEntity<Page<ImportacaoLinhaResponseDto>> linhas(@PathVariable UUID id,
                                                                   @RequestParam(required = false) String situacao,
                                                                   @PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(servico.linhas(id, situacao, pageable));
    }

    @GetMapping
    public ResponseEntity<Page<ImportacaoResponseDto>> listar(@PageableDefault(size = 20) Pageable pageable) {
        return ResponseEntity.ok(servico.listar(pageable));
    }
}
