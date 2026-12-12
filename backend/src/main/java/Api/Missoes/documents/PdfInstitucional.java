package Api.Missoes.documents;

import Api.Missoes.utils.FormatoBrasileiro;
import org.openpdf.text.Chunk;
import org.openpdf.text.Document;
import org.openpdf.text.DocumentException;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.Image;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.BaseFont;
import org.openpdf.text.pdf.ColumnText;
import org.openpdf.text.pdf.PdfContentByte;
import org.openpdf.text.pdf.PdfPageEventHelper;
import org.openpdf.text.pdf.PdfTemplate;
import org.openpdf.text.pdf.PdfWriter;

import java.awt.Color;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.LocalDateTime;

/**
 * Identidade visual dos relatórios da Secretaria de Missões (IEADPE · Caruaru) em PDF: cores, fontes, a logomarca
 * oficial e a moldura de cada página (cabeçalho com a marca e o título; rodapé com a emissão e "Página X de Y").
 *
 * <p>A moldura é desenhada por um evento de página, numa faixa reservada pelas margens: o conteúdo nunca passa
 * por cima dela, e as tabelas longas continuam na página seguinte abaixo do cabeçalho. As cores são as da
 * interface (marinho #0E3A5C, azul institucional #14578C).</p>
 */
public final class PdfInstitucional {

    public static final Color MARINHO = new Color(0x0E, 0x3A, 0x5C);
    public static final Color AZUL = new Color(0x14, 0x57, 0x8C);
    public static final Color CEU = new Color(0x7A, 0xB8, 0xE4);
    public static final Color BRASA = new Color(0xD7, 0x15, 0x2B);
    public static final Color ARDOSIA = new Color(0x22, 0x32, 0x41);
    public static final Color SUAVE = new Color(0x52, 0x62, 0x73);
    public static final Color LINHA = new Color(0xE1, 0xE8, 0xEF);
    public static final Color GELO = new Color(0xED, 0xF4, 0xFA);
    public static final Color ZEBRA = new Color(0xF6, 0xF9, 0xFC);
    /** Paleta sóbria dos relatórios administrativos: texto quase preto, rótulos grafite, fios e zebra cinza. */
    public static final Color PRETO = new Color(20, 20, 20);
    public static final Color GRAFITE = new Color(38, 43, 47);
    public static final Color CINZA_BORDA = new Color(200, 204, 208);
    public static final Color CINZA_LINHA = new Color(244, 245, 246);

    public static final String IGREJA = "Igreja Evangélica Assembleia de Deus em Pernambuco";
    public static final String SECRETARIA = "Secretaria de Missões · Filial Caruaru";

    /** Margens: a de cima e a de baixo reservam o cabeçalho e o rodapé de cada página. */
    public static final float MARGEM_LATERAL = 36f;
    public static final float MARGEM_SUPERIOR = 92f;
    public static final float MARGEM_INFERIOR = 50f;

    // Helvetica criada uma vez (fonte padrão do PDF, CP1252 cobre os acentos do português).
    private static final BaseFont HELVETICA = baseFont(BaseFont.HELVETICA);
    private static final BaseFont HELVETICA_NEGRITO = baseFont(BaseFont.HELVETICA_BOLD);
    private static final byte[] LOGO = lerLogo();

    private PdfInstitucional() {
    }

    public static Font fonte(float tamanho, boolean negrito, Color cor) {
        return new Font(negrito ? HELVETICA_NEGRITO : HELVETICA, tamanho, Font.NORMAL, cor);
    }

    public static Document novoDocumento(Rectangle pagina) {
        return new Document(pagina, MARGEM_LATERAL, MARGEM_LATERAL, MARGEM_SUPERIOR, MARGEM_INFERIOR);
    }

    /** Liga a moldura institucional ao documento. Chame antes de {@code doc.open()}. */
    public static void instalarMoldura(PdfWriter writer, String titulo, String periodo, LocalDateTime geradoEm) {
        writer.setPageEvent(new Moldura(titulo, periodo, geradoEm));
    }

    /**
     * Título de uma seção do documento: o nome em negrito e, ao lado, um complemento em cinza. Com {@code destino},
     * vira o alvo de um marcador do PDF.
     */
    public static Paragraph secao(String texto, String complemento, String destino) {
        // Entrelinha explícita: sem ela o parágrafo herda uma pequena e o título encosta no que vem embaixo.
        Paragraph p = new Paragraph(15);
        Chunk titulo = new Chunk(texto, fonte(11, true, PRETO));
        if (destino != null) titulo.setLocalDestination(destino);
        p.add(titulo);
        if (complemento != null) p.add(new Chunk("   " + complemento, fonte(8.5f, false, GRAFITE)));
        p.setSpacingBefore(16);
        p.setSpacingAfter(7);
        p.setKeepTogether(true);
        return p;
    }

    /** A logomarca oficial (emblema 1000×799 reduzido, com transparência), na altura pedida e sem distorcer. */
    public static Image logo(float altura) {
        try {
            Image img = Image.getInstance(LOGO);
            img.scaleToFit(altura * img.getWidth() / img.getHeight(), altura);
            return img;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static final class Moldura extends PdfPageEventHelper {

        private final String titulo;
        private final String periodo;
        private final String emissao;
        private PdfTemplate totalPaginas;
        private int paginas;

        Moldura(String titulo, String periodo, LocalDateTime geradoEm) {
            this.titulo = titulo;
            this.periodo = periodo;
            this.emissao = "Emitido em " + FormatoBrasileiro.dataHora(geradoEm);
        }

        private Image marca;

        @Override
        public void onOpenDocument(PdfWriter writer, Document doc) {
            totalPaginas = writer.getDirectContent().createTemplate(30, 12);
        }

        @Override
        public void onEndPage(PdfWriter writer, Document doc) {
            paginas++;
            PdfContentByte cb = writer.getDirectContent();
            Rectangle pagina = doc.getPageSize();
            float esquerda = doc.left();
            float direita = doc.right();
            float topo = pagina.getHeight() - 24;

            // Cabeçalho: logomarca, igreja e secretaria à esquerda; relatório e período à direita. A mesma imagem
            // em todas as páginas: o PDF guarda a logomarca uma vez só e cada página só a referencia.
            if (marca == null) marca = logo(40);
            marca.setAbsolutePosition(esquerda, topo - 40);
            try {
                cb.addImage(marca);
            } catch (DocumentException e) {
                throw new IllegalStateException("Não foi possível desenhar a logomarca no PDF.", e);
            }
            float texto = esquerda + marca.getScaledWidth() + 10;
            escrever(cb, Element.ALIGN_LEFT, IGREJA.toUpperCase(FormatoBrasileiro.PT_BR),
                    fonte(8.5f, true, MARINHO), texto, topo - 16);
            escrever(cb, Element.ALIGN_LEFT, SECRETARIA, fonte(8.5f, false, SUAVE), texto, topo - 28);
            escrever(cb, Element.ALIGN_RIGHT, titulo, fonte(9, true, MARINHO), direita, topo - 16);
            if (periodo != null) {
                escrever(cb, Element.ALIGN_RIGHT, "Período: " + periodo, fonte(8.5f, false, SUAVE), direita,
                        topo - 28);
            }
            // Fio marinho com um traço vermelho da chama da marca na ponta.
            float fio = topo - 50;
            retangulo(cb, MARINHO, esquerda, fio, direita - esquerda, 1.6f);
            retangulo(cb, BRASA, esquerda, fio, 36, 1.6f);

            // Rodapé: emissão à esquerda, "Página X de Y" à direita.
            float base = doc.bottom() - 18;
            cb.setColorStroke(LINHA);
            cb.setLineWidth(0.6f);
            cb.moveTo(esquerda, base + 10);
            cb.lineTo(direita, base + 10);
            cb.stroke();
            escrever(cb, Element.ALIGN_LEFT, "IEADPE Caruaru · Secretaria de Missões · " + emissao,
                    fonte(7.5f, false, SUAVE), esquerda, base);
            Font rodape = fonte(7.5f, false, SUAVE);
            // "Página N de" e, logo depois, o total, que só se conhece ao fechar o documento.
            float larguraTotal = 12;
            escrever(cb, Element.ALIGN_RIGHT, "Página " + writer.getPageNumber() + " de", rodape,
                    direita - larguraTotal - 2.5f, base);
            cb.addTemplate(totalPaginas, direita - larguraTotal, base);
        }

        @Override
        public void onCloseDocument(PdfWriter writer, Document doc) {
            totalPaginas.beginText();
            totalPaginas.setFontAndSize(HELVETICA, 7.5f);
            totalPaginas.setColorFill(SUAVE);
            totalPaginas.setTextMatrix(0, 0);
            // Contadas no fim de cada página: o número corrente do writer, ao fechar, não é confiável.
            totalPaginas.showText(String.valueOf(paginas));
            totalPaginas.endText();
        }

        private static void escrever(PdfContentByte cb, int alinhamento, String texto, Font fonte, float x,
                                     float y) {
            ColumnText.showTextAligned(cb, alinhamento, new Phrase(texto, fonte), x, y, 0);
        }

        private static void retangulo(PdfContentByte cb, Color cor, float x, float y, float largura, float altura) {
            cb.setColorFill(cor);
            cb.rectangle(x, y, largura, altura);
            cb.fill();
        }
    }

    private static BaseFont baseFont(String nome) {
        try {
            return BaseFont.createFont(nome, BaseFont.CP1252, BaseFont.NOT_EMBEDDED);
        } catch (DocumentException | IOException e) {
            throw new IllegalStateException("Fonte padrão do PDF indisponível: " + nome, e);
        }
    }

    private static byte[] lerLogo() {
        try (InputStream in = PdfInstitucional.class.getResourceAsStream("/documentos/ieadpe-caruaru.png")) {
            if (in == null) {
                throw new IllegalStateException("Logomarca não encontrada em /documentos/ieadpe-caruaru.png.");
            }
            return in.readAllBytes();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
