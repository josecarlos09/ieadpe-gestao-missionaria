package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Resumo;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** O PDF dos relatórios com muitas linhas: várias páginas, cabeçalho da tabela e moldura em todas, total no fim. */
class RelatorioPdfDocumentTest {

    private final RelatorioPdfDocument pdf = new RelatorioPdfDocument();

    @Test
    void relatorioGrandeQuebraEmPaginasRepetindoCabecalhoEMoldura() throws Exception {
        List<Map<String, Object>> linhas = new ArrayList<>();
        BigDecimal soma = BigDecimal.ZERO.setScale(2);
        for (int i = 0; i < 1500; i++) {
            Map<String, Object> l = new LinkedHashMap<>();
            l.put("data", LocalDate.of(2026, 1 + i % 12, 1 + i % 28).toString());
            l.put("talao", "T" + (10000 + i));
            l.put("agente", "Agente com um nome bem comprido para testar a quebra " + i);
            l.put("congregacao", "Congregação " + (i % 40));
            l.put("area", "Área " + (i % 7));
            l.put("valorFolha", new BigDecimal("10.00"));
            l.put("folhas", 3L);
            l.put("valor", new BigDecimal("30.00"));
            soma = soma.add(new BigDecimal("30.00"));
            linhas.add(l);
        }
        RelatorioDto r = new RelatorioDto("arrecadacao-periodo", "Arrecadação no período",
                "Período: 01/01/2026 a 31/12/2026", "01/01/2026 a 31/12/2026", List.of(),
                new Resumo(soma, 1500, 1500, 4500, 1500, 40, 7),
                List.of(RelatorioDto.data("data", "Data"), RelatorioDto.texto("talao", "Talão"),
                        RelatorioDto.texto("agente", "Agente"), RelatorioDto.texto("congregacao", "Congregação"),
                        RelatorioDto.texto("area", "Área"), RelatorioDto.moeda("valorFolha", "Valor da folha"),
                        RelatorioDto.inteiro("folhas", "Folhas"), RelatorioDto.moeda("valor", "Valor")),
                linhas, Map.of("folhas", 4500L, "valor", soma), LocalDateTime.of(2026, 12, 11, 9, 30), null);

        byte[] bytes = pdf.gerar(r, "Secretaria Teste");
        Files.write(Path.of("target", "relatorio-grande.pdf"), bytes);
        Files.write(Path.of("target", "relatorio-grande.xlsx"), new RelatorioExcelDocument().gerar(r, "Teste"));

        try (var doc = Loader.loadPDF(bytes)) {
            int paginas = doc.getNumberOfPages();
            assertThat(paginas).isGreaterThan(20);
            PDFTextStripper stripper = new PDFTextStripper();
            for (int p = 1; p <= paginas; p++) {
                stripper.setStartPage(p);
                stripper.setEndPage(p);
                String pagina = stripper.getText(doc);
                assertThat(pagina).as("página " + p).contains("Valor da folha")
                        .contains("IGREJA EVANGÉLICA ASSEMBLEIA DE DEUS EM PERNAMBUCO")
                        .containsPattern("Página " + p + " de ?" + paginas);
            }
            stripper.setStartPage(paginas);
            stripper.setEndPage(paginas);
            assertThat(stripper.getText(doc)).contains("Total geral").contains("R$ 45.000,00");
        }
    }

    @Test
    void cadaValorApareceUmaVezMaisOTotalGeralSemSubtotais() throws Exception {
        List<Map<String, Object>> linhas = List.of(
                linha("Agreste", "Sede", 100), linha("Agreste", "Boa Vista", 50), linha("Sertão", "Centro", 20));
        RelatorioDto r = new RelatorioDto("por-congregacao", "Arrecadação por congregação", "Período: x",
                "01/12/2026 a 11/12/2026", List.of(), new Resumo(new BigDecimal("170.00"), 3, 3, 3, 3, 3, 2),
                List.of(RelatorioDto.texto("nome", "Congregação"), RelatorioDto.texto("area", "Área"),
                        RelatorioDto.moeda("valor", "Valor")), linhas,
                Map.of("valor", new BigDecimal("170.00")), LocalDateTime.of(2026, 12, 11, 9, 30), null);
        byte[] bytes = pdf.gerar(r, "Teste");
        Files.write(Path.of("target", "relatorio-por-congregacao.pdf"), bytes);
        try (var doc = Loader.loadPDF(bytes)) {
            String texto = new PDFTextStripper().getText(doc);
            assertThat(texto).doesNotContain("Subtotal").contains("Total geral");
            assertThat(texto.split("R\\$ 150,00", -1)).as("R$ 150,00 não aparece").hasSize(1);
            assertThat(texto.split("R\\$ 100,00", -1)).as("R$ 100,00 uma vez").hasSize(2);
            // R$ 170,00: no total arrecadado dos indicadores e no total geral da tabela.
            assertThat(texto.split("R\\$ 170,00", -1)).hasSize(3);
        }
        Files.write(Path.of("target", "relatorio-por-congregacao.xlsx"), new RelatorioExcelDocument().gerar(r, "Teste"));
    }

    private static Map<String, Object> linha(String area, String nome, int valor) {
        Map<String, Object> l = new LinkedHashMap<>();
        l.put("area", area);
        l.put("nome", nome);
        l.put("valor", new BigDecimal(valor).setScale(2));
        return l;
    }
}
