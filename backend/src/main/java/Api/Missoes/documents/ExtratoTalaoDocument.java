package Api.Missoes.documents;

import Api.Missoes.utils.FormatoBrasileiro;
import org.openpdf.text.Chunk;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Rectangle;
import org.openpdf.text.pdf.PdfAction;
import org.openpdf.text.pdf.PdfOutline;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

import static Api.Missoes.documents.PdfInstitucional.*;

/**
 * Extrato de um talão, no mesmo padrão administrativo dos relatórios ({@link RelatorioPdfDocument}): a moldura
 * institucional em todas as páginas; o título com o fio grosso; os dados do talão em pares "RÓTULO valor" (com quem
 * está, situação e o resumo financeiro); as prestações de contas com o total; o histórico de entregas; e o espaço de
 * conferência. Tabelas com o cabeçalho repetido em cada página e linhas que nunca se partem entre duas páginas.
 */
@Component
public class ExtratoTalaoDocument {

    public record Entrega(String agente, LocalDateTime inicio, LocalDateTime fim, String motivo, String responsavel) {
    }

    /** Uma prestação de contas do talão. */
    public record Prestacao(LocalDate data, String agente, int folhas, BigDecimal valor) {
    }

    public record Dados(String numero, BigDecimal valorFace, String situacao, String agente, String congregacao,
                        String area, String observacoes, LocalDateTime cadastradoEm, List<Entrega> entregas,
                        List<Prestacao> prestacoes, String emitidoPor, LocalDateTime geradoEm) {
    }

    public static String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(Locale.of("pt", "BR")).format(valor).replace(' ', ' ');
    }

    public byte[] gerar(Dados d) {
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        Document doc = novoDocumento(PageSize.A4);
        PdfWriter writer = PdfWriter.getInstance(doc, saida);
        instalarMoldura(writer, "Extrato do talão nº " + d.numero(), null, d.geradoEm());
        doc.addTitle("Extrato do talão nº " + d.numero());
        doc.addAuthor(d.emitidoPor());
        doc.addCreator(IGREJA + " — " + SECRETARIA);
        doc.open();

        // Marcadores no painel lateral do leitor de PDF: um clique leva a cada parte do extrato.
        writer.setViewerPreferences(PdfWriter.PageModeUseOutlines);
        PdfOutline raiz = writer.getDirectContent().getRootOutline();
        new PdfOutline(raiz, PdfAction.gotoLocalPage("resumo", false), "Resumo");
        new PdfOutline(raiz, PdfAction.gotoLocalPage("prestacoes", false), "Prestações de contas");
        new PdfOutline(raiz, PdfAction.gotoLocalPage("entregas", false), "Histórico de entregas");
        new PdfOutline(raiz, PdfAction.gotoLocalPage("conferencia", false), "Conferência");

        RelatorioPdfDocument.cabecalho(doc, "Extrato do talão nº " + d.numero(),
                "Extrato de talão missionário · " + SECRETARIA);
        informacoes(doc, d);
        prestacoes(doc, d.prestacoes());
        entregas(doc, d.entregas());
        conferencia(doc);
        doc.close();
        return saida.toByteArray();
    }

    // ----- Informações do talão -----

    /**
     * Os dados do talão em pares "RÓTULO  valor", no padrão dos relatórios: à esquerda o que identifica o talão e
     * com quem ele está; à direita o resumo financeiro e a emissão. As observações fecham o bloco.
     */
    private static void informacoes(Document doc, Dados d) {
        int folhas = d.prestacoes().stream().mapToInt(Prestacao::folhas).sum();
        BigDecimal total = d.prestacoes().stream().map(Prestacao::valor).reduce(BigDecimal.ZERO, BigDecimal::add);
        LocalDate ultima = d.prestacoes().stream().map(Prestacao::data).filter(Objects::nonNull)
                .max(LocalDate::compareTo).orElse(null);

        // Destino do marcador "Resumo" no painel lateral do leitor de PDF.
        Paragraph ancora = new Paragraph();
        Chunk marca = new Chunk(" ", fonte(1, false, GRAFITE));
        marca.setLocalDestination("resumo");
        ancora.add(marca);
        doc.add(ancora);

        int esq = Element.ALIGN_LEFT;
        int dir = Element.ALIGN_RIGHT;
        PdfPTable t = new PdfPTable(new float[]{1, 1});
        t.setWidthPercentage(100);
        t.setSpacingAfter(6);
        RelatorioPdfDocument.metadado(t, "TALÃO", "nº " + d.numero() + "   ·   folhas de "
                + FormatoBrasileiro.moeda(d.valorFace()), esq, 1);
        RelatorioPdfDocument.metadado(t, "SITUAÇÃO", d.situacao(), dir, 1);
        RelatorioPdfDocument.metadado(t, "AGENTE", d.agente() == null ? "Com nenhum agente no momento" : d.agente(),
                esq, 1);
        RelatorioPdfDocument.metadado(t, "TOTAL RECEBIDO", FormatoBrasileiro.moeda(total), dir, 1);
        RelatorioPdfDocument.metadado(t, "CONGREGAÇÃO", d.congregacao(), esq, 1);
        RelatorioPdfDocument.metadado(t, "FOLHAS PRESTADAS", FormatoBrasileiro.inteiro(folhas) + " em "
                + contagem(d.prestacoes().size(), "prestação", "prestações"), dir, 1);
        RelatorioPdfDocument.metadado(t, "ÁREA", d.area(), esq, 1);
        RelatorioPdfDocument.metadado(t, "ÚLTIMA PRESTAÇÃO", ultima == null ? "—" : FormatoBrasileiro.data(ultima),
                dir, 1);
        RelatorioPdfDocument.metadado(t, "CADASTRADO EM", d.cadastradoEm() == null ? "—"
                : FormatoBrasileiro.data(d.cadastradoEm().toLocalDate()), esq, 1);
        RelatorioPdfDocument.metadado(t, "EMITIDO POR", d.emitidoPor(), dir, 1);
        if (d.observacoes() != null && !d.observacoes().isBlank()) {
            RelatorioPdfDocument.metadado(t, "OBSERVAÇÕES", d.observacoes(), esq, 2);
        }
        doc.add(t);
    }

    // ----- Tabelas -----

    /**
     * As prestações em ordem, numeradas (para conferir com as folhas na mão). Quando todas são do mesmo agente, o
     * nome sai da tabela e vai para o título da seção, em vez de se repetir em cada linha.
     */
    private static void prestacoes(Document doc, List<Prestacao> lista) {
        List<String> agentes = lista.stream().map(Prestacao::agente).filter(Objects::nonNull).distinct().toList();
        boolean umAgente = agentes.size() <= 1;
        String complemento = contagem(lista.size(), "registro", "registros")
                + (umAgente && !agentes.isEmpty() ? " · todas de " + agentes.getFirst() : "");
        doc.add(secao("Prestações de contas", complemento, "prestacoes"));
        TabelaPdf t = new TabelaPdf(umAgente ? new float[]{0.6f, 1.6f, 1, 1.5f} : new float[]{0.6f, 1.3f, 3.4f, 1, 1.5f});
        t.cabecalho("Nº", true);
        t.cabecalho("Data", false);
        if (!umAgente) t.cabecalho("Agente", false);
        t.cabecalho("Folhas", true);
        t.cabecalho("Valor", true);
        if (lista.isEmpty()) {
            t.vazia("Nenhuma prestação de contas deste talão.");
        }
        int folhas = 0;
        int ordem = 0;
        BigDecimal total = BigDecimal.ZERO;
        for (Prestacao p : lista) {
            t.dado(String.valueOf(++ordem), true);
            t.dado(p.data() == null ? "—" : FormatoBrasileiro.data(p.data()), false);
            if (!umAgente) t.dado(p.agente(), false);
            t.dado(FormatoBrasileiro.inteiro(p.folhas()), true);
            t.dado(FormatoBrasileiro.moeda(p.valor()), true);
            folhas += p.folhas();
            total = total.add(p.valor());
        }
        if (!lista.isEmpty()) {
            t.total("Total recebido", false, umAgente ? 2 : 3);
            t.total(FormatoBrasileiro.inteiro(folhas), true, 1);
            t.total(FormatoBrasileiro.moeda(total), true, 1);
        }
        doc.add(t.pdf());
    }

    /** Quem registrou cada entrega só aparece quando há o dado (o extrato do próprio agente não o traz). */
    private static void entregas(Document doc, List<Entrega> lista) {
        doc.add(secao("Histórico de entregas",
                lista.isEmpty() ? "da mais recente à primeira" : contagem(lista.size(), "entrega", "entregas")
                        + " · da mais recente à primeira", "entregas"));
        boolean comResponsavel = lista.stream().anyMatch(e -> e.responsavel() != null);
        TabelaPdf t = new TabelaPdf(comResponsavel ? new float[]{2.3f, 1.65f, 1.65f, 1.15f, 1.85f}
                : new float[]{2.8f, 1.7f, 1.7f, 1.3f});
        t.cabecalho("Agente", false);
        t.cabecalho("Entregue em", false);
        t.cabecalho("Até", false);
        t.cabecalho("Situação", false);
        if (comResponsavel) t.cabecalho("Registrado por", false);
        if (lista.isEmpty()) {
            t.vazia("O talão ainda não foi entregue a nenhum agente.");
        }
        for (Entrega e : lista) {
            t.dado(e.agente(), false);
            t.dado(FormatoBrasileiro.dataHora(e.inicio()), false);
            t.dado(e.fim() == null ? "—" : FormatoBrasileiro.dataHora(e.fim()), false);
            t.dado(e.motivo(), false);
            if (comResponsavel) t.dado(e.responsavel() == null ? "—" : e.responsavel(), false);
        }
        doc.add(t.pdf());
    }

    // ----- Conferência -----

    /** Linhas para preencher à mão na entrega do talão; o bloco não se parte entre páginas. */
    private static void conferencia(Document doc) {
        doc.add(secao("Conferência", "preenchimento à mão, na devolução ou no fim do talão", "conferencia"));
        PdfPTable conf = new PdfPTable(new float[]{1, 1, 1});
        conf.setWidthPercentage(100);
        conf.setKeepTogether(true);
        for (String campo : List.of("Folhas devolvidas", "Valor recebido (R$)", "Data")) {
            conf.addCell(linhaAssinatura(campo, 1));
        }
        conf.addCell(linhaAssinatura("Conferido por", 2));
        conf.addCell(linhaAssinatura("Assinatura do agente", 1));
        doc.add(conf);
    }

    private static PdfPCell linhaAssinatura(String rotulo, int colspan) {
        PdfPCell c = new PdfPCell();
        c.setColspan(colspan);
        c.setBorder(Rectangle.NO_BORDER);
        c.setPaddingTop(30);
        c.setPaddingRight(16);
        c.setPaddingLeft(0);
        PdfPTable linha = new PdfPTable(1);
        linha.setWidthPercentage(100);
        PdfPCell fio = new PdfPCell(new Paragraph(rotulo, fonte(7.5f, false, SUAVE)));
        fio.setBorder(Rectangle.TOP);
        fio.setBorderColorTop(SUAVE);
        fio.setBorderWidthTop(0.6f);
        fio.setPaddingTop(4);
        fio.setPaddingLeft(0);
        linha.addCell(fio);
        c.addElement(linha);
        return c;
    }

    private static String contagem(int n, String singular, String plural) {
        return n == 1 ? "1 " + singular : FormatoBrasileiro.inteiro(n) + " " + plural;
    }
}
