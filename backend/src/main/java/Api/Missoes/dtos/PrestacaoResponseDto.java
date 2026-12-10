package Api.Missoes.dtos;

import Api.Missoes.dtos.AgenteResponseDto.Referencia;
import Api.Missoes.enums.OrigemPrestacao;
import Api.Missoes.models.PrestacaoContasModel;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

public record PrestacaoResponseDto(UUID id, TalaoResumo talao, Referencia agente, Referencia congregacao,
                                   Referencia area, LocalDate dataPrestacao, int quantidadeFolhas,
                                   BigDecimal valorUnitario, BigDecimal valorTotal, boolean finalizaTalao,
                                   OrigemPrestacao origem, String observacoes, String registradoPor,
                                   LocalDateTime registradoEm, boolean estornada, LocalDateTime estornadaEm,
                                   String estornadaPor, String motivoEstorno) {

    public record TalaoResumo(UUID id, String numero, BigDecimal valorFace) {
    }

    public static PrestacaoResponseDto de(PrestacaoContasModel p) {
        return new PrestacaoResponseDto(p.getPrestacaoId(),
                new TalaoResumo(p.getTalao().getTalaoId(), p.getTalao().getNumero(), p.getTalao().getValorFace()),
                new Referencia(p.getAgente().getAgenteId(), p.getAgente().getNome()),
                new Referencia(p.getCongregacao().getId(), p.getCongregacao().getNome()),
                new Referencia(p.getArea().getId(), p.getArea().getNome()),
                p.getDataPrestacao(), p.getQuantidadeFolhas(), p.getValorUnitario(), p.getValorTotal(),
                p.isFinalizaTalao(), p.getOrigem(), p.getObservacoes(),
                p.getRegistradoPor() == null ? null : p.getRegistradoPor().getLogin(), p.getRegistradoEm(),
                p.isEstornada(), p.getEstornadaEm(),
                p.getEstornadaPor() == null ? null : p.getEstornadaPor().getLogin(), p.getMotivoEstorno());
    }

    /** Para o agente: sem quem lançou ou estornou. */
    public static PrestacaoResponseDto doAgente(PrestacaoContasModel p) {
        PrestacaoResponseDto d = de(p);
        return new PrestacaoResponseDto(d.id, d.talao, d.agente, d.congregacao, d.area, d.dataPrestacao,
                d.quantidadeFolhas, d.valorUnitario, d.valorTotal, d.finalizaTalao, d.origem, d.observacoes, null,
                d.registradoEm, d.estornada, d.estornadaEm, null, d.motivoEstorno);
    }
}
