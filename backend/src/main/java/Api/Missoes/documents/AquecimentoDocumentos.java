package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Prepara os geradores de PDF e Excel logo depois que a aplicação sobe, numa thread à parte (não atrasa o início).
 *
 * <p>Sem isso, o primeiro PDF depois de cada reinício levava cerca de 7 s, e o primeiro Excel cerca de 3 s: é o tempo
 * de a JVM carregar e compilar as classes do OpenPDF e do Apache POI, as fontes e a logomarca. Os seguintes levam
 * cerca de 0,3 s. Gerando um documento de exemplo (descartado, sem dados do banco) uma vez, esse custo sai do
 * caminho de quem pede o primeiro relatório.</p>
 */
@Component
public class AquecimentoDocumentos {

    private static final Logger LOG = LoggerFactory.getLogger(AquecimentoDocumentos.class);

    private final RelatorioPdfDocument pdf;
    private final RelatorioExcelDocument excel;
    private final ExtratoTalaoDocument extrato;

    public AquecimentoDocumentos(RelatorioPdfDocument pdf, RelatorioExcelDocument excel, ExtratoTalaoDocument extrato) {
        this.pdf = pdf;
        this.excel = excel;
        this.extrato = extrato;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void aquecer() {
        Thread t = new Thread(this::gerarExemplos, "aquecimento-documentos");
        t.setDaemon(true);
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    void gerarExemplos() {
        long inicio = System.nanoTime();
        try {
            LocalDateTime agora = LocalDateTime.now();
            RelatorioDto r = new RelatorioDto("aquecimento", "Aquecimento", "", "01/01/2026 a 31/01/2026", List.of(),
                    new RelatorioDto.Resumo(BigDecimal.TEN, 1, 1, 1, 1, 1, 1),
                    List.of(new RelatorioDto.Coluna("nome", "Nome", "texto"),
                            new RelatorioDto.Coluna("data", "Data", "data"),
                            new RelatorioDto.Coluna("folhas", "Folhas", "inteiro"),
                            new RelatorioDto.Coluna("valor", "Valor", "moeda")),
                    List.of(Map.of("nome", "Exemplo", "data", "2026-01-01", "folhas", 1, "valor", BigDecimal.TEN)),
                    Map.of("folhas", 1, "valor", BigDecimal.TEN), agora, null);
            pdf.gerar(r, "Sistema");
            excel.gerar(r, "Sistema");
            extrato.gerar(new ExtratoTalaoDocument.Dados("0", BigDecimal.TEN, "Disponível", null, null, null, null,
                    agora, List.of(), List.of(new ExtratoTalaoDocument.Prestacao(LocalDate.now(), "Exemplo", 1,
                    BigDecimal.TEN)), "Sistema", agora));
            LOG.info("Geradores de PDF e Excel prontos em {} ms.", (System.nanoTime() - inicio) / 1_000_000);
        } catch (RuntimeException e) {
            // Só uma otimização: se falhar, o primeiro documento de verdade apenas demora mais.
            LOG.warn("Não foi possível preparar os geradores de documentos: {}", e.getMessage());
        }
    }
}
