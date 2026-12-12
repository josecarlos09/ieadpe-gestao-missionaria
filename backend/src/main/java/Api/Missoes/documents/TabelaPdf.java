package Api.Missoes.documents;

import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.Phrase;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;

import java.awt.Color;

import static Api.Missoes.documents.PdfInstitucional.*;

/**
 * Tabela no padrão dos relatórios administrativos (o mesmo do sistema de referência, com as cores da IEADPE):
 * cabeçalho marinho com os títulos em branco, repetido em cada página; linhas alternando branco e cinza-claro,
 * separadas por um fio cinza; total geral em negrito, sobre fundo gelo, com fio marinho em cima. Números à direita;
 * texto à esquerda.
 *
 * <p>Uma linha nunca é cortada entre duas páginas (vai inteira para a seguinte), e o cabeçalho reaparece no topo
 * de cada página. A tabela é escrita de uma vez: escrever em blocos (tabela "incompleta") perdia o cabeçalho
 * quando um bloco começava exatamente numa página nova; o tamanho já é contido pelo limite de linhas do
 * serviço ({@code aplicacao.relatorios.max-linhas}).</p>
 */
public final class TabelaPdf {

    private final PdfPTable tabela;
    private final int colunas;
    /** Células de dados já escritas: dão a linha corrente, para alternar o fundo. */
    private int celulas;

    public TabelaPdf(float[] larguras) {
        this.colunas = larguras.length;
        this.tabela = new PdfPTable(larguras);
        tabela.setWidthPercentage(100);
        tabela.setSpacingBefore(2);
        tabela.setHeaderRows(1);
        tabela.setSplitLate(true);
    }

    public PdfPTable pdf() {
        return tabela;
    }

    public void cabecalho(String texto, boolean numerica) {
        PdfPCell c = celula(texto, fonte(8, true, Color.WHITE), numerica);
        c.setBackgroundColor(MARINHO);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(MARINHO);
        c.setBorderWidth(1);
        c.setPaddingTop(7);
        c.setPaddingBottom(8);
        tabela.addCell(c);
    }

    public void dado(String texto, boolean numerica) {
        boolean par = (celulas++ / colunas) % 2 == 1;
        PdfPCell c = celula(texto, fonte(8, false, PRETO), numerica);
        if (par) c.setBackgroundColor(CINZA_LINHA);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(CINZA_BORDA);
        c.setBorderWidth(0.5f);
        tabela.addCell(c);
    }

    /** Uma célula da linha de total geral: negrito marinho, fundo gelo, fio marinho em cima. */
    public void total(String texto, boolean numerica, int colspan) {
        PdfPCell c = celula(texto, fonte(9, true, MARINHO), numerica);
        c.setColspan(colspan);
        c.setBackgroundColor(GELO);
        c.setBorder(Rectangle.TOP | Rectangle.BOTTOM);
        c.setBorderColorTop(MARINHO);
        c.setBorderWidthTop(1.3f);
        c.setBorderColorBottom(MARINHO);
        c.setBorderWidthBottom(0.6f);
        c.setPaddingTop(8);
        c.setPaddingBottom(9);
        tabela.addCell(c);
    }

    /** Linha única para quando não há registros. */
    public void vazia(String mensagem) {
        PdfPCell c = new PdfPCell(new Phrase(mensagem, fonte(9, false, GRAFITE)));
        c.setColspan(colunas);
        c.setHorizontalAlignment(Element.ALIGN_CENTER);
        c.setBorder(Rectangle.BOTTOM);
        c.setBorderColor(CINZA_BORDA);
        c.setBorderWidth(0.6f);
        c.setPadding(18);
        tabela.addCell(c);
    }

    private static PdfPCell celula(String texto, Font fonte, boolean numerica) {
        PdfPCell c = new PdfPCell(new Phrase(texto, fonte));
        c.setHorizontalAlignment(numerica ? Element.ALIGN_RIGHT : Element.ALIGN_LEFT);
        c.setVerticalAlignment(Element.ALIGN_MIDDLE);
        c.setPaddingTop(5.5f);
        c.setPaddingBottom(6.5f);
        c.setPaddingLeft(7);
        c.setPaddingRight(7);
        return c;
    }
}
