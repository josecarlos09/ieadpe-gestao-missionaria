package Api.Missoes.documents;

import org.openpdf.text.*;
import org.openpdf.text.pdf.*;

import java.awt.Color;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * Identidade visual dos documentos (extratos e relatórios): faixa azul royal com o nome da igreja e do departamento,
 * título, período, data de geração e responsável; rodapé com o lema e a paginação. Sem logotipo até a coordenação
 * fornecer os arquivos oficiais.
 */
public final class CabecalhoInstitucional {

    public static final Color TINTA = new Color(0x0B, 0x2A, 0x6F);
    public static final Color CEU = new Color(0x7C, 0xB8, 0xF2);
    public static final Color ARDOSIA = new Color(0x26, 0x32, 0x4F);
    public static final Color SUAVE = new Color(0x56, 0x60, 0x7A);
    public static final Color LINHA = new Color(0xE3, 0xE8, 0xF1);
    public static final Color FUNDO_ZEBRA = new Color(0xF4, 0xF6, 0xFA);

    public static final String IGREJA = "Assembleia de Deus em Pernambuco — Filial Caruaru";
    public static final String DEPARTAMENTO = "Departamento de Missões";
    public static final String LEMA =
            "Missão se faz com os pés dos que vão, os joelhos dos que oram e as mãos de quem contribui.";

    private static final DateTimeFormatter DATA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    private CabecalhoInstitucional() {
    }

    public static Font fonte(float tamanho, int estilo, Color cor) {
        return FontFactory.getFont(FontFactory.HELVETICA, BaseFont.CP1252, BaseFont.EMBEDDED, tamanho, estilo, cor);
    }

    /** Documento A4 com margens que deixam espaço para o rodapé institucional. */
    public static Document novoDocumento(Rectangle pagina) {
        return new Document(pagina, 36, 36, 36, 54);
    }

    /** Registra o rodapé (lema e "Página N") em todas as páginas. */
    public static void instalarRodape(PdfWriter writer) {
        writer.setPageEvent(new PdfPageEventHelper() {
            @Override
            public void onEndPage(PdfWriter w, Document d) {
                PdfContentByte cb = w.getDirectContent();
                cb.setColorStroke(LINHA);
                cb.setLineWidth(0.6f);
                cb.moveTo(d.left(), d.bottom() - 14);
                cb.lineTo(d.right(), d.bottom() - 14);
                cb.stroke();
                Font f = fonte(7.5f, Font.ITALIC, SUAVE);
                ColumnText.showTextAligned(cb, Element.ALIGN_LEFT,
                        new Phrase(DEPARTAMENTO + " · " + LEMA, f), d.left(), d.bottom() - 26, 0);
                ColumnText.showTextAligned(cb, Element.ALIGN_RIGHT,
                        new Phrase("Página " + w.getPageNumber(), fonte(7.5f, Font.NORMAL, SUAVE)),
                        d.right(), d.bottom() - 26, 0);
            }
        });
    }

    /**
     * Faixa institucional e bloco do título.
     *
     * @param periodo texto do período analisado; {@code null} quando não se aplica
     */
    public static void escrever(Document doc, String titulo, String periodo, String emitidoPor,
                                LocalDateTime geradoEm) {
        PdfPTable faixa = new PdfPTable(1);
        faixa.setWidthPercentage(100);
        PdfPCell celula = new PdfPCell();
        celula.setBackgroundColor(TINTA);
        celula.setBorder(Rectangle.NO_BORDER);
        celula.setPadding(14);
        celula.setPaddingBottom(16);
        Paragraph igreja = new Paragraph(IGREJA, fonte(9, Font.NORMAL, CEU));
        Paragraph departamento = new Paragraph(DEPARTAMENTO, fonte(15, Font.BOLD, Color.WHITE));
        departamento.setSpacingBefore(2);
        celula.addElement(igreja);
        celula.addElement(departamento);
        faixa.addCell(celula);
        PdfPCell fio = new PdfPCell();
        fio.setFixedHeight(3);
        fio.setBackgroundColor(CEU);
        fio.setBorder(Rectangle.NO_BORDER);
        faixa.addCell(fio);
        doc.add(faixa);

        Paragraph t = new Paragraph(titulo, fonte(16, Font.BOLD, TINTA));
        t.setSpacingBefore(16);
        doc.add(t);
        StringBuilder meta = new StringBuilder();
        if (periodo != null) {
            meta.append("Período: ").append(periodo).append("   ·   ");
        }
        meta.append("Gerado em ").append(DATA_HORA.format(geradoEm));
        if (emitidoPor != null) {
            meta.append(" por ").append(emitidoPor);
        }
        Paragraph m = new Paragraph(meta.toString(), fonte(8.5f, Font.NORMAL, SUAVE));
        m.setSpacingBefore(3);
        m.setSpacingAfter(14);
        doc.add(m);
    }

    /** Título de seção com fio azul à esquerda. */
    public static Paragraph secao(String texto) {
        Paragraph p = new Paragraph(texto.toUpperCase(java.util.Locale.ROOT), fonte(8.5f, Font.BOLD, TINTA));
        p.setSpacingBefore(14);
        p.setSpacingAfter(6);
        return p;
    }

    public static PdfPCell rotulo(String texto) {
        PdfPCell c = new PdfPCell(new Phrase(texto, fonte(7.5f, Font.BOLD, SUAVE)));
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingBottom(1);
        return c;
    }

    public static PdfPCell valor(String texto) {
        PdfPCell c = new PdfPCell(new Phrase(texto == null || texto.isBlank() ? "—" : texto,
                fonte(10.5f, Font.NORMAL, ARDOSIA)));
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingBottom(8);
        return c;
    }

    public static PdfPCell cabecalhoTabela(String texto, int alinhamento) {
        PdfPCell c = new PdfPCell(new Phrase(texto, fonte(8, Font.BOLD, Color.WHITE)));
        c.setBackgroundColor(TINTA);
        c.setBorderColor(TINTA);
        c.setPadding(6);
        c.setHorizontalAlignment(alinhamento);
        return c;
    }

    public static PdfPCell celulaTabela(String texto, int alinhamento, boolean zebra) {
        PdfPCell c = new PdfPCell(new Phrase(texto, fonte(9, Font.NORMAL, ARDOSIA)));
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(LINHA);
        c.setPadding(6);
        c.setHorizontalAlignment(alinhamento);
        if (zebra) {
            c.setBackgroundColor(FUNDO_ZEBRA);
        }
        return c;
    }
}
