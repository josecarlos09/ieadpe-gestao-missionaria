package Api.Missoes.controllers;

import Api.Missoes.dtos.AgenteResponseDto;
import Api.Missoes.dtos.AssociacaoResponseDto;
import Api.Missoes.dtos.MeuTalaoResponseDto;
import Api.Missoes.dtos.MeuResumoResponseDto;
import Api.Missoes.dtos.PrestacaoResponseDto;
import Api.Missoes.enums.SituacaoTalao;
import Api.Missoes.services.MeService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import Api.Missoes.services.ExtratoTalaoService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Área do agente: tudo a partir do usuário do token (somente perfil AGENTE). */
@RestController
@RequestMapping("/me")
public class MeController {

    private final MeService servico;

    private final ExtratoTalaoService extratos;

    public MeController(MeService servico, ExtratoTalaoService extratos) {
        this.servico = servico;
        this.extratos = extratos;
    }

    @GetMapping("/agente")
    public ResponseEntity<AgenteResponseDto> meuCadastro() {
        return ResponseEntity.ok(AgenteResponseDto.de(servico.meuAgente()));
    }

    @GetMapping("/taloes")
    public ResponseEntity<Page<MeuTalaoResponseDto>> meusTaloes(@RequestParam(required = false) SituacaoTalao situacao,
                                                                @PageableDefault(size = 20, sort = "numero",
                                                                        direction = Sort.Direction.ASC) Pageable pageable) {
        return ResponseEntity.ok(servico.meusTaloes(situacao, pageable));
    }

    @GetMapping("/taloes/{id}")
    public ResponseEntity<MeuTalaoResponseDto> meuTalao(@PathVariable UUID id) {
        return ResponseEntity.ok(servico.meuTalao(id));
    }

    @GetMapping("/taloes/{id}/associacoes")
    public ResponseEntity<List<AssociacaoResponseDto>> associacoes(@PathVariable UUID id) {
        return ResponseEntity.ok(servico.minhasAssociacoes(id).stream().map(AssociacaoResponseDto::de).toList());
    }

    @GetMapping(value = "/taloes/{id}/extrato.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> extrato(@PathVariable UUID id) {
        return ArquivoHttp.anexo(extratos.meuExtrato(id), MediaType.APPLICATION_PDF);
    }

    @GetMapping("/prestacoes")
    public ResponseEntity<Page<PrestacaoResponseDto>> minhasPrestacoes(
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(
                    iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate desde,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(
                    iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate ate,
            @PageableDefault(size = 20, sort = {"dataPrestacao", "registradoEm"}, direction = Sort.Direction.DESC)
            Pageable pageable) {
        return ResponseEntity.ok(servico.minhasPrestacoes(desde, ate, pageable).map(PrestacaoResponseDto::doAgente));
    }

    @GetMapping("/resumo")
    public ResponseEntity<MeuResumoResponseDto> resumo() {
        return ResponseEntity.ok(servico.meuResumo());
    }

    /** Entregas de talão ao agente, sem quem registrou (dado interno da coordenação). */
    public record MinhaEntrega(UUID id, PrestacaoResponseDto.TalaoResumo talao, java.time.LocalDateTime inicio,
                               java.time.LocalDateTime fim, Api.Missoes.enums.MotivoFimAssociacao motivoFim) {
    }

    @GetMapping("/entregas")
    public ResponseEntity<List<MinhaEntrega>> entregas() {
        return ResponseEntity.ok(servico.minhasEntregas().stream()
                .map(a -> new MinhaEntrega(a.getAssociacaoId(), new PrestacaoResponseDto.TalaoResumo(
                        a.getTalao().getTalaoId(), a.getTalao().getNumero(), a.getTalao().getValorFace()),
                        a.getInicio(), a.getFim(), a.getMotivoFim()))
                .toList());
    }
}
