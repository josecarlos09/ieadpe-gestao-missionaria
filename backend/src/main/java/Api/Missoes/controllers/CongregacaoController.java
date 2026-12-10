package Api.Missoes.controllers;

import Api.Missoes.dtos.CadastroApoioResponseDto;
import Api.Missoes.models.CongregacaoModel;
import Api.Missoes.services.impl.CongregacaoServiceImpl;
import Api.Missoes.specifications.SpecificationsTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/congregacoes")
public class CongregacaoController extends CadastroApoioControllerBase<CongregacaoModel> {

    public CongregacaoController(CongregacaoServiceImpl servico) {
        super(servico, "congregação");
    }

    @GetMapping
    public ResponseEntity<Page<CadastroApoioResponseDto>> listar(SpecificationsTemplate.CongregacaoSpec filtro,
                                                                 @PageableDefault(size = 20, sort = "nome",
                                                                         direction = Sort.Direction.ASC) Pageable pageable) {
        return ResponseEntity.ok(servico().listar(filtro, pageable).map(CadastroApoioResponseDto::de));
    }
}
