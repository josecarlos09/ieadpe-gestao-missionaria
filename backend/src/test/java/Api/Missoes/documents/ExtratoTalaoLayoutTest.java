package Api.Missoes.documents;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** O extrato longo: várias páginas, cabeçalho da tabela repetido e o total batendo com as linhas. */
class ExtratoTalaoLayoutTest {

    @Test
    void extratoLongoQuebraEmPaginasRepeteOCabecalhoESomaCerto() throws Exception {
        // Marcadores clicáveis (painel lateral do leitor) para cada parte.
        List<ExtratoTalaoDocument.Prestacao> prestacoes = new ArrayList<>();
        for (int i = 0; i < 90; i++) {
            prestacoes.add(new ExtratoTalaoDocument.Prestacao(LocalDate.of(2026, 1, 1).plusDays(i),
                    "Maria das Graças Albuquerque", 2, new BigDecimal("40.00")));
        }
        List<ExtratoTalaoDocument.Entrega> entregas = List.of(
                new ExtratoTalaoDocument.Entrega("Maria das Graças Albuquerque", LocalDateTime.of(2026, 1, 1, 9, 0),
                        null, "Em andamento", "Administrador do Sistema"),
                new ExtratoTalaoDocument.Entrega("João Pedro", LocalDateTime.of(2025, 11, 3, 10, 30),
                        LocalDateTime.of(2025, 12, 31, 17, 0), "Transferido", "Administrador do Sistema"));
        var dados = new ExtratoTalaoDocument.Dados("013951", new BigDecimal("20.00"), "Com agente",
                "Maria das Graças Albuquerque", "Congregação Vila Kennedy", "Área 3", "Capa levemente rasgada.",
                LocalDateTime.of(2025, 10, 2, 8, 15), entregas, prestacoes, "Administrador do Sistema",
                LocalDateTime.of(2026, 12, 11, 16, 0));

        byte[] pdf = new ExtratoTalaoDocument().gerar(dados);
        Files.createDirectories(Path.of("target"));
        Files.write(Path.of("target/extrato-talao-grande.pdf"), pdf);

        try (var doc = Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isGreaterThan(1);
            var marcadores = new ArrayList<String>();
            for (var item = doc.getDocumentCatalog().getDocumentOutline().getFirstChild(); item != null;
                 item = item.getNextSibling()) marcadores.add(item.getTitle());
            assertThat(marcadores).containsExactly("Resumo", "Prestações de contas", "Histórico de entregas",
                    "Conferência");
            PDFTextStripper leitor = new PDFTextStripper();
            for (int p = 1; p <= doc.getNumberOfPages(); p++) {
                leitor.setStartPage(p);
                leitor.setEndPage(p);
                String pagina = leitor.getText(doc);
                assertThat(pagina).contains("Extrato do talão nº 013951").contains("Página " + p + " de");
            }
            leitor.setStartPage(2);
            leitor.setEndPage(2);
            assertThat(leitor.getText(doc)).contains("Data").contains("Folhas").contains("Valor");
            String tudo = new PDFTextStripper().getText(doc);
            assertThat(tudo).contains("Total recebido").contains("R$ 3.600,00").contains("180")
                    .contains("Histórico de entregas").contains("Conferido por").contains("Capa levemente rasgada.");
        }
    }
}
