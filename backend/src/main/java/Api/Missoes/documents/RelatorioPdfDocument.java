package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import org.openpdf.text.*;
import org.openpdf.text.pdf.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

import static Api.Missoes.documents.CabecalhoInstitucional.*;

/** PDF de qualquer relatório: faixa institucional, filtros, tabela com linha de total. Paisagem se tiver muitas colunas. */
@Component
public class RelatorioPdfDocument {

    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public byte[] gerar(RelatorioDto r, String emitidoPor) {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        boolean largo = r.colunas().size() > 6 || (r.historico() != null && r.historico().meses().size() > 4);
        Document doc = novoDocumento(largo ? PageSize.A4.rotate() : PageSize.A4);
        PdfWriter writer = PdfWriter.getInstance(doc, saida);
        instalarRodape(writer);
        doc.addTitle(r.titulo());
        doc.addCreator(DEPARTAMENTO);
        doc.open();
        escrever(doc, r.titulo(), null, emitidoPor, r.geradoEm());
        Paragraph filtros = new Paragraph(r.filtros(), fonte(9, Font.NORMAL, ARDOSIA));
        filtros.setSpacingAfter(10);
        doc.add(filtros);

        List<Coluna> colunas = r.colunas();
        float[] larguras = new float[colunas.size()];
        for (int i = 0; i < colunas.size(); i++) {
            larguras[i] = "texto".equals(colunas.get(i).tipo()) ? 2.6f : 1.2f;
        }
        PdfPTable t = new PdfPTable(larguras);
        t.setWidthPercentage(100);
        t.setHeaderRows(1);
        for (Coluna c : colunas) {
            t.addCell(cabecalhoTabela(c.titulo(), alinhamento(c)));
        }
        if (r.linhas().isEmpty()) {
            PdfPCell vazio = celulaTabela("Nenhuma prestação de contas no período.", Element.ALIGN_LEFT, false);
            vazio.setColspan(colunas.size());
            t.addCell(vazio);
        }
        boolean zebra = false;
        for (Map<String, Object> linha : r.linhas()) {
            for (Coluna c : colunas) {
                t.addCell(celulaTabela(formatar(c, linha.get(c.chave())), alinhamento(c), zebra));
            }
            zebra = !zebra;
        }
        for (int i = 0; i < colunas.size(); i++) {
            Coluna c = colunas.get(i);
            String texto = i == 0 ? "Total" : r.totais().containsKey(c.chave())
                    ? formatar(c, r.totais().get(c.chave())) : "";
            PdfPCell total = new PdfPCell(new Phrase(texto, fonte(9, Font.BOLD, TINTA)));
            total.setBorder(Rectangle.TOP);
            total.setBorderColor(TINTA);
            total.setBorderWidthTop(1.2f);
            total.setPadding(6);
            total.setHorizontalAlignment(i == 0 ? Element.ALIGN_LEFT : alinhamento(c));
            t.addCell(total);
        }
        doc.add(t);
        if (r.historico() != null && !r.historico().linhas().isEmpty()) {
            historico(doc, r.historico());
        }
        doc.close();
        return saida.toByteArray();
    }

    private static void historico(Document doc, RelatorioDto.Historico h) {
        doc.add(secao("Histórico mensal"));
        int n = h.meses().size();
        float[] larguras = new float[n + 2];
        larguras[0] = 2.6f;
        for (int i = 1; i < larguras.length; i++) larguras[i] = 1.1f;
        PdfPTable t = new PdfPTable(larguras);
        t.setWidthPercentage(100);
        t.setHeaderRows(1);
        t.addCell(cabecalhoTabela("Nome", Element.ALIGN_LEFT));
        for (String m : h.meses()) t.addCell(cabecalhoTabela(m, Element.ALIGN_RIGHT));
        t.addCell(cabecalhoTabela("Total", Element.ALIGN_RIGHT));
        boolean zebra = false;
        for (RelatorioDto.LinhaHistorico l : h.linhas()) {
            t.addCell(celulaTabela(l.rotulo(), Element.ALIGN_LEFT, zebra));
            for (var v : l.valores()) t.addCell(celulaTabela(ExtratoTalaoDocument.moeda(v), Element.ALIGN_RIGHT, zebra));
            t.addCell(celulaTabela(ExtratoTalaoDocument.moeda(l.total()), Element.ALIGN_RIGHT, zebra));
            zebra = !zebra;
        }
        java.math.BigDecimal geral = java.math.BigDecimal.ZERO;
        PdfPCell rotulo = new PdfPCell(new Phrase("Total", fonte(9, Font.BOLD, TINTA)));
        rotulo.setBorder(Rectangle.TOP);
        rotulo.setPadding(6);
        t.addCell(rotulo);
        for (var v : h.totais()) {
            geral = geral.add(v);
            t.addCell(totalCelula(ExtratoTalaoDocument.moeda(v)));
        }
        t.addCell(totalCelula(ExtratoTalaoDocument.moeda(geral)));
        doc.add(t);
    }

    private static PdfPCell totalCelula(String texto) {
        PdfPCell c = new PdfPCell(new Phrase(texto, fonte(9, Font.BOLD, TINTA)));
        c.setBorder(Rectangle.TOP);
        c.setPadding(6);
        c.setHorizontalAlignment(Element.ALIGN_RIGHT);
        return c;
    }

    private static int alinhamento(Coluna c) {
        return "texto".equals(c.tipo()) || "data".equals(c.tipo()) ? Element.ALIGN_LEFT : Element.ALIGN_RIGHT;
    }

    static String formatar(Coluna c, Object valor) {
        if (valor == null) return "—";
        return switch (c.tipo()) {
            case "moeda" -> ExtratoTalaoDocument.moeda(valor instanceof BigDecimal b ? b
                    : new BigDecimal(valor.toString()));
            case "data" -> DATA.format(LocalDate.parse(valor.toString()));
            case "inteiro" -> String.format(java.util.Locale.of("pt", "BR"), "%,d", ((Number) valor).longValue());
            default -> valor.toString();
        };
    }
}
