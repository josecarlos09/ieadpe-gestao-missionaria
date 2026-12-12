package Api.Missoes.controllers;

import Api.Missoes.dtos.CadastroApoioRecordDto;
import Api.Missoes.dtos.CadastroApoioResponseDto;
import Api.Missoes.models.AreaModel;
import Api.Missoes.services.impl.AreaServiceImpl;
import Api.Missoes.specifications.SpecificationsTemplate;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/areas")
public class AreaController extends CadastroApoioControllerBase<AreaModel> {

    private final AreaServiceImpl areas;

    public AreaController(AreaServiceImpl servico) {
        super(servico, "área");
        this.areas = servico;
    }

    /** Cada área vem com quantas congregações tem (contadas numa consulta só para a página). */
    @GetMapping
    public ResponseEntity<Page<CadastroApoioResponseDto>> listar(SpecificationsTemplate.AreaSpec filtro,
                                                                 @PageableDefault(size = 20, sort = "nome",
                                                                         direction = Sort.Direction.ASC) Pageable pageable) {
        Page<AreaModel> pagina = areas.listar(filtro, pageable);
        Map<UUID, Long> congregacoes = areas.contarCongregacoes(pagina.map(AreaModel::getId).getContent());
        return ResponseEntity.ok(pagina.map(a -> CadastroApoioResponseDto.de(a, congregacoes.getOrDefault(a.getId(), 0L))));
    }

    @PostMapping
    public ResponseEntity<CadastroApoioResponseDto> criar(@RequestBody @Valid CadastroApoioRecordDto dto) {
        return criado(CadastroApoioResponseDto.de(areas.criar(dto.nome())));
    }

    @PutMapping("/{id}")
    public ResponseEntity<CadastroApoioResponseDto> atualizar(@PathVariable UUID id,
                                                              @RequestHeader(value = "If-Match", required = false) String ifMatch,
                                                              @RequestBody @Valid CadastroApoioRecordDto dto) {
        return atualizado(CadastroApoioResponseDto.de(areas.atualizar(id, versaoObrigatoria(ifMatch), dto.nome())));
    }
}
