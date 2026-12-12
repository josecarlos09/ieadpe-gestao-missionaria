package Api.Missoes.controllers;

import Api.Missoes.dtos.CadastroApoioResponseDto;
import Api.Missoes.dtos.CongregacaoRecordDto;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.services.impl.CongregacaoServiceImpl;
import Api.Missoes.specifications.SpecificationsTemplate;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/congregacoes")
public class CongregacaoController extends CadastroApoioControllerBase<CongregacaoModel> {

    private final CongregacaoServiceImpl congregacoes;

    public CongregacaoController(CongregacaoServiceImpl servico) {
        super(servico, "congregação");
        this.congregacoes = servico;
    }

    @GetMapping
    public ResponseEntity<Page<CadastroApoioResponseDto>> listar(SpecificationsTemplate.CongregacaoSpec filtro,
                                                                 @PageableDefault(size = 20, sort = "nome",
                                                                         direction = Sort.Direction.ASC) Pageable pageable) {
        return ResponseEntity.ok(congregacoes.listar(filtro, pageable).map(CadastroApoioResponseDto::de));
    }

    @PostMapping
    public ResponseEntity<CadastroApoioResponseDto> criar(@RequestBody @Valid CongregacaoRecordDto dto) {
        return criado(CadastroApoioResponseDto.de(congregacoes.criar(dto.nome(), dto.areaId())));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CadastroApoioResponseDto> atualizar(@PathVariable UUID id,
                                                              @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                              @RequestBody @Valid CongregacaoRecordDto dto) {
        return atualizado(CadastroApoioResponseDto.de(
                congregacoes.atualizar(id, versaoObrigatoria(ifMatch), dto.nome(), dto.areaId())));
    }
}
