package Api.Missoes.documents;

import org.openpdf.text.*;
import org.openpdf.text.pdf.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

import static Api.Missoes.documents.CabecalhoInstitucional.*;

/** Extrato do talão: identificação, agente, histórico de entregas e espaço para conferência. */
@Component
public class ExtratoTalaoDocument {

    public record Entrega(String agente, LocalDateTime inicio, LocalDateTime fim, String motivo, String responsavel) {
    }

    public record Dados(String numero, BigDecimal valorFace, String situacao, String agente, String congregacao,
                        String area, String observacoes, List<Entrega> entregas, String emitidoPor,
                        LocalDateTime geradoEm) {
    }

    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    public static String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(Locale.of("pt", "BR")).format(valor).replace(' ', ' ');
    }

    public byte[] gerar(Dados d) {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        Document doc = novoDocumento(PageSize.A4);
        PdfWriter writer = PdfWriter.getInstance(doc, saida);
        instalarRodape(writer);
        doc.addTitle("Extrato do talão " + d.numero());
        doc.addCreator(DEPARTAMENTO);
        doc.open();
        escrever(doc, "Extrato do talão nº " + d.numero(), null, d.emitidoPor(), d.geradoEm());

        doc.add(secao("Identificação"));
        PdfPTable id = new PdfPTable(new float[]{1, 1, 1});
        id.setWidthPercentage(100);
        id.addCell(rotulo("NÚMERO"));
        id.addCell(rotulo("VALOR DE CADA FOLHA"));
        id.addCell(rotulo("SITUAÇÃO"));
        id.addCell(valor(d.numero()));
        id.addCell(valor(moeda(d.valorFace())));
        id.addCell(valor(d.situacao()));
        id.addCell(rotulo("AGENTE"));
        id.addCell(rotulo("CONGREGAÇÃO"));
        id.addCell(rotulo("ÁREA"));
        id.addCell(valor(d.agente()));
        id.addCell(valor(d.congregacao()));
        id.addCell(valor(d.area()));
        doc.add(id);
        if (d.observacoes() != null) {
            doc.add(new Paragraph("Observações: " + d.observacoes(), fonte(9, Font.ITALIC, SUAVE)));
        }

        doc.add(secao("Histórico de entregas"));
        PdfPTable h = new PdfPTable(new float[]{3.2f, 1.4f, 1.4f, 1.6f, 2.2f});
        h.setWidthPercentage(100);
        h.setHeaderRows(1);
        for (String c : List.of("Agente", "Entregue em", "Até", "Situação", "Registrado por")) {
            h.addCell(cabecalhoTabela(c, Element.ALIGN_LEFT));
        }
        if (d.entregas().isEmpty()) {
            PdfPCell vazio = celulaTabela("O talão ainda não foi entregue a nenhum agente.", Element.ALIGN_LEFT, false);
            vazio.setColspan(5);
            h.addCell(vazio);
        }
        boolean zebra = false;
        for (Entrega e : d.entregas()) {
            h.addCell(celulaTabela(e.agente(), Element.ALIGN_LEFT, zebra));
            h.addCell(celulaTabela(DATA.format(e.inicio()), Element.ALIGN_LEFT, zebra));
            h.addCell(celulaTabela(e.fim() == null ? "—" : DATA.format(e.fim()), Element.ALIGN_LEFT, zebra));
            h.addCell(celulaTabela(e.motivo(), Element.ALIGN_LEFT, zebra));
            h.addCell(celulaTabela(e.responsavel() == null ? "—" : e.responsavel(), Element.ALIGN_LEFT, zebra));
            zebra = !zebra;
        }
        doc.add(h);

        doc.add(secao("Conferência"));
        PdfPTable conf = new PdfPTable(new float[]{1, 1, 1});
        conf.setWidthPercentage(100);
        for (String campo : List.of("Folhas devolvidas", "Valor recebido (R$)", "Data")) {
            conf.addCell(linhaAssinatura(campo));
        }
        PdfPCell conferido = linhaAssinatura("Conferido por");
        conferido.setColspan(2);
        conf.addCell(conferido);
        conf.addCell(linhaAssinatura("Assinatura do agente"));
        doc.add(conf);

        doc.close();
        return saida.toByteArray();
    }

    private static PdfPCell linhaAssinatura(String rotulo) {
        PdfPCell c = new PdfPCell(new Phrase(rotulo, fonte(7.5f, Font.NORMAL, SUAVE)));
        c.setBorder(Rectangle.TOP);
        c.setBorderColor(SUAVE);
        c.setBorderWidthTop(0.6f);
        c.setPaddingTop(4);
        c.setPaddingRight(14);
        c.setFixedHeight(48);
        c.setVerticalAlignment(Element.ALIGN_TOP);
        PdfPCell externo = new PdfPCell();
        externo.setBorder(Rectangle.NO_BORDER);
        externo.setPaddingTop(26);
        externo.setPaddingRight(14);
        PdfPTable interno = new PdfPTable(1);
        interno.setWidthPercentage(100);
        interno.addCell(c);
        externo.addElement(interno);
        return externo;
    }
}
