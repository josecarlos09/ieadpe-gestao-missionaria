package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import Api.Missoes.utils.FormatoBrasileiro;
import org.openpdf.text.Chunk;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static Api.Missoes.documents.PdfInstitucional.*;

/**
 * PDF de qualquer relatório, a partir do mesmo {@link RelatorioDto} da tela e do Excel.
 *
 * <p>Relatório administrativo, no padrão do sistema de referência (Bruno Cesta Básica) com a identidade IEADPE:
 * moldura institucional em todas as páginas ({@link PdfInstitucional}); na primeira, o título com uma linha de
 * descrição e um fio grosso embaixo; os metadados em pares "RÓTULO valor" separados por fios (período, filtros,
 * emissão, responsável, registros, total arrecadado e as contagens do recorte); depois a tabela, com o total
 * geral, e, nos relatórios que têm, o histórico mensal. Sem subtotais: cada
 * valor aparece uma vez na linha dele e outra no total geral. Paisagem quando as colunas não cabem em retrato.</p>
 */
@Component
public class RelatorioPdfDocument {

    public byte[] gerar(RelatorioDto r, String emitidoPor) {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        boolean largo = r.colunas().size() > 6 || (r.historico() != null && r.historico().meses().size() > 5);
        Document doc = novoDocumento(largo ? PageSize.A4.rotate() : PageSize.A4);
        PdfWriter writer = PdfWriter.getInstance(doc, saida);
        instalarMoldura(writer, r.titulo(), r.periodo(), r.geradoEm());
        doc.addTitle(r.titulo());
        doc.addSubject(r.filtros());
        doc.addAuthor(emitidoPor);
        doc.addCreator(IGREJA + " — " + SECRETARIA);
        doc.open();

        cabecalho(doc, r.titulo(), "Relatório administrativo · " + SECRETARIA);
        informacoes(doc, r, emitidoPor);
        tabela(doc, r);
        if (r.historico() != null && !r.historico().linhas().isEmpty()) {
            historico(doc, r.historico());
        }
        doc.close();
        return saida.toByteArray();
    }

    // ----- Primeira página -----

    /** O título do relatório, a descrição e um fio grosso marinho, como no relatório de referência. */
    static void cabecalho(Document doc, String titulo, String descricaoTexto) {
        Paragraph t = new Paragraph(titulo, fonte(19, true, PRETO));
        t.setSpacingAfter(4);
        doc.add(t);
        Paragraph descricao = new Paragraph(descricaoTexto, fonte(9, false, GRAFITE));
        descricao.setSpacingAfter(11);
        doc.add(descricao);
        PdfPTable fio = new PdfPTable(1);
        fio.setWidthPercentage(100);
        fio.setSpacingAfter(10);
        PdfPCell c = new PdfPCell();
        c.setFixedHeight(2);
        c.setBackgroundColor(MARINHO);
        c.setBorder(Rectangle.NO_BORDER);
        fio.addCell(c);
        doc.add(fio);
    }

    /**
     * Metadados em duas colunas, cada par "RÓTULO  valor" numa célula com fio embaixo: à esquerda o que foi pedido
     * (período, filtros, quem emitiu), à direita o que se encontrou (registros, total, emissão). As contagens do
     * recorte fecham o bloco numa linha só.
     */
    private static void informacoes(Document doc, RelatorioDto r, String emitidoPor) {
        String filtros = r.filtrosAplicados().isEmpty() ? "Nenhum (todas as áreas, congregações e agentes)"
                : r.filtrosAplicados().stream().map(f -> f.rotulo() + ": " + f.valor())
                .collect(Collectors.joining("; "));
        RelatorioDto.Resumo resumo = r.resumo();
        PdfPTable t = new PdfPTable(new float[]{1, 1});
        t.setWidthPercentage(100);
        t.setSpacingAfter(16);
        metadado(t, "PERÍODO", r.periodo(), Element.ALIGN_LEFT, 1);
        metadado(t, "REGISTROS ENCONTRADOS", FormatoBrasileiro.inteiro(r.linhas().size()), Element.ALIGN_RIGHT, 1);
        metadado(t, "FILTROS", filtros, Element.ALIGN_LEFT, 1);
        metadado(t, "TOTAL ARRECADADO", FormatoBrasileiro.moeda(resumo.valor()), Element.ALIGN_RIGHT, 1);
        metadado(t, "EMITIDO POR", emitidoPor, Element.ALIGN_LEFT, 1);
        metadado(t, "EMITIDO EM", FormatoBrasileiro.dataHora(r.geradoEm()), Element.ALIGN_RIGHT, 1);
        metadado(t, "NO RECORTE", String.join("   ·   ",
                FormatoBrasileiro.inteiro(resumo.prestacoes()) + " prestações",
                FormatoBrasileiro.inteiro(resumo.taloes()) + " talões",
                FormatoBrasileiro.inteiro(resumo.folhas()) + " folhas",
                FormatoBrasileiro.inteiro(resumo.agentes()) + " agentes",
                FormatoBrasileiro.inteiro(resumo.congregacoes()) + " congregações",
                FormatoBrasileiro.inteiro(resumo.areas()) + " áreas"), Element.ALIGN_LEFT, 2);
        doc.add(t);
    }

    static void metadado(PdfPTable t, String rotulo, String valor, int alinhamento, int colspan) {
        Paragraph texto = new Paragraph();
        texto.add(new Chunk(rotulo + "   ", fonte(7, true, GRAFITE)));
        texto.add(new Chunk(valor == null || valor.isBlank() ? "—" : valor, fonte(8.5f, false, PRETO)));
        texto.setAlignment(alinhamento);
        PdfPCell c = new PdfPCell(texto);
        c.setColspan(colspan);
        c.setHorizontalAlignment(alinhamento);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(CINZA_BORDA);
        c.setBorderWidth(0.8f);
        c.setPaddingTop(5);
        c.setPaddingBottom(8);
        c.setPaddingLeft(0);
        c.setPaddingRight(0);
        t.addCell(c);
    }

    // ----- Tabela detalhada -----

    private static void tabela(Document doc, RelatorioDto r) {
        List<Coluna> colunas = r.colunas();
        float[] larguras = new float[colunas.size()];
        for (int i = 0; i < colunas.size(); i++) larguras[i] = largura(colunas.get(i));
        TabelaPdf t = new TabelaPdf(larguras);
        for (Coluna c : colunas) t.cabecalho(c.titulo(), c.numerica());

        if (r.linhas().isEmpty()) {
            t.vazia("Nenhuma prestação de contas encontrada com esses filtros no período.");
        }
        for (Map<String, Object> linha : r.linhas()) {
            for (Coluna c : colunas) t.dado(formatar(c, linha.get(c.chave())), c.numerica());
        }
        totalGeral(t, colunas, r.totais());
        doc.add(t.pdf());
    }

    /**
     * Linha do total geral: o rótulo ocupa as colunas de texto do começo (para não quebrar numa coluna estreita,
     * como a de data) e cada número fica embaixo da sua coluna.
     */
    private static void totalGeral(TabelaPdf t, List<Coluna> colunas, Map<String, Object> valores) {
        int inicio = 1;
        while (inicio < colunas.size() && !valores.containsKey(colunas.get(inicio).chave())
                && !colunas.get(inicio).numerica()) {
            inicio++;
        }
        t.total("Total geral", false, inicio);
        for (int i = inicio; i < colunas.size(); i++) {
            Coluna c = colunas.get(i);
            t.total(valores.containsKey(c.chave()) ? formatar(c, valores.get(c.chave())) : "", c.numerica(), 1);
        }
    }

    private static float largura(Coluna c) {
        // Códigos curtos (talão) e nomes longos (agente) pedem larguras diferentes das do tipo.
        if ("talao".equals(c.chave())) return 1.3f;
        if ("agente".equals(c.chave())) return 3.6f;
        return switch (c.tipo()) {
            case "texto" -> 2.4f;
            case "moeda" -> 1.8f;
            case "data" -> 1.4f;
            // Colunas de contagem: pelo menos a largura do título ("Prestações"), para ele não quebrar no meio.
            default -> Math.max(1.05f, c.titulo().length() * 0.16f);
        };
    }

    // ----- Histórico mensal -----

    private static void historico(Document doc, RelatorioDto.Historico h) {
        doc.add(secao("Histórico mensal", "valor arrecadado em cada mês do período", null));
        int n = h.meses().size();
        float[] larguras = new float[n + 2];
        larguras[0] = 2.6f;
        for (int i = 1; i < larguras.length; i++) larguras[i] = 1.15f;
        TabelaPdf t = new TabelaPdf(larguras);
        t.cabecalho("Nome", false);
        for (String m : h.meses()) t.cabecalho(m, true);
        t.cabecalho("Total", true);
        for (RelatorioDto.LinhaHistorico l : h.linhas()) {
            t.dado(l.rotulo(), false);
            for (BigDecimal v : l.valores()) t.dado(v.signum() == 0 ? "—" : FormatoBrasileiro.moeda(v), true);
            t.dado(FormatoBrasileiro.moeda(l.total()), true);
        }
        BigDecimal geral = BigDecimal.ZERO;
        t.total("Total geral", false, 1);
        for (BigDecimal v : h.totais()) {
            geral = geral.add(v);
            t.total(v.signum() == 0 ? "—" : FormatoBrasileiro.moeda(v), true, 1);
        }
        t.total(FormatoBrasileiro.moeda(geral), true, 1);
        doc.add(t.pdf());
    }

    static String formatar(Coluna c, Object valor) {
        if (valor == null) return "—";
        return switch (c.tipo()) {
            case "moeda" -> FormatoBrasileiro.moeda(valor instanceof BigDecimal b ? b : new BigDecimal(valor.toString()));
            case "data" -> FormatoBrasileiro.data(LocalDate.parse(valor.toString()));
            case "inteiro" -> FormatoBrasileiro.inteiro(((Number) valor).longValue());
            default -> valor.toString();
        };
    }
}
