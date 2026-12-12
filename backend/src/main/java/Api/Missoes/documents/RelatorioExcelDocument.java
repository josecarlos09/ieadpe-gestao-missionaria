package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import Api.Missoes.utils.FormatoBrasileiro;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.PrintSetup;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.VerticalAlignment;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFCellStyle;
import org.apache.poi.xssf.usermodel.XSSFColor;
import org.apache.poi.xssf.usermodel.XSSFFont;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Planilha do relatório, a partir do mesmo {@link RelatorioDto} da tela e do PDF (mesmas linhas, mesmos totais).
 *
 * <p>Composição da aba "Relatório", de cima para baixo: a identificação (igreja, secretaria e título); a ficha
 * (período, filtros, emissão) e o resumo, em pares rótulo e valor; a tabela, com cabeçalho, uma linha por registro
 * e a linha "Total". Os rótulos ficam na coluna A e os valores ocupam as colunas seguintes mescladas, então nada
 * depende da largura das colunas da tabela. A largura de cada coluna é medida pelo maior texto que ela vai mostrar
 * (já formatado em reais e datas), para nada sair cortado. Números, moedas e datas são células numéricas, prontas
 * para somar e filtrar. Para imprimir: A4, ajustado à largura da página, com o cabeçalho da tabela repetido e o
 * número da página no rodapé.</p>
 */
@Component
public class RelatorioExcelDocument {

    private static final String SEM_REGISTROS = "Nenhuma prestação de contas encontrada com esses filtros no período.";

    /** Estilos de uma planilha (o POI exige criar por planilha). */
    private static final class Estilos {
        final CellStyle marca, titulo, rotulo, valor, secao, resumoRotulo, resumoMoeda, resumoInteiro, cabecalho,
                cabecalhoNumero, texto, moeda, inteiro, data, vazio, totalTexto, totalMoeda, totalInteiro;

        Estilos(XSSFWorkbook wb) {
            short fmtMoeda = wb.createDataFormat().getFormat("\"R$\" #,##0.00");
            short fmtInteiro = wb.createDataFormat().getFormat("#,##0");
            short fmtData = wb.createDataFormat().getFormat("dd/mm/yyyy");

            marca = estilo(wb, fonte(wb, 10, true, PdfInstitucional.MARINHO), null);
            titulo = estilo(wb, fonte(wb, 16, true, PdfInstitucional.MARINHO), null);
            rotulo = estilo(wb, fonte(wb, 10, true, PdfInstitucional.SUAVE), null);
            XSSFCellStyle v = estilo(wb, fonte(wb, 10, false, PdfInstitucional.ARDOSIA), null);
            v.setWrapText(true);
            valor = v;
            secao = estilo(wb, fonte(wb, 11, true, PdfInstitucional.MARINHO), null);
            resumoRotulo = linha(estilo(wb, fonte(wb, 10, false, PdfInstitucional.ARDOSIA), null));
            XSSFCellStyle rm = linha(estilo(wb, fonte(wb, 12, true, PdfInstitucional.MARINHO), null));
            rm.setDataFormat(fmtMoeda);
            rm.setAlignment(HorizontalAlignment.LEFT);
            resumoMoeda = rm;
            XSSFCellStyle ri = linha(estilo(wb, fonte(wb, 10, true, PdfInstitucional.MARINHO), null));
            ri.setDataFormat(fmtInteiro);
            ri.setAlignment(HorizontalAlignment.LEFT);
            resumoInteiro = ri;

            XSSFFont fonteCabecalho = fonte(wb, 10, true, PdfInstitucional.MARINHO);
            cabecalho = cabecalho(estilo(wb, fonteCabecalho, PdfInstitucional.GELO), HorizontalAlignment.LEFT);
            cabecalhoNumero = cabecalho(estilo(wb, fonteCabecalho, PdfInstitucional.GELO), HorizontalAlignment.RIGHT);

            XSSFFont corpo = fonte(wb, 10, false, PdfInstitucional.ARDOSIA);
            texto = linha(estilo(wb, corpo, null));
            XSSFCellStyle m = linha(estilo(wb, corpo, null));
            m.setDataFormat(fmtMoeda);
            moeda = m;
            XSSFCellStyle in = linha(estilo(wb, corpo, null));
            in.setDataFormat(fmtInteiro);
            inteiro = in;
            XSSFCellStyle d = linha(estilo(wb, corpo, null));
            d.setDataFormat(fmtData);
            d.setAlignment(HorizontalAlignment.LEFT);
            data = d;
            vazio = estilo(wb, fonte(wb, 10, false, PdfInstitucional.SUAVE), null);

            XSSFFont negrito = fonte(wb, 10, true, PdfInstitucional.MARINHO);
            totalTexto = total(estilo(wb, negrito, PdfInstitucional.GELO));
            XSSFCellStyle tm = total(estilo(wb, negrito, PdfInstitucional.GELO));
            tm.setDataFormat(fmtMoeda);
            totalMoeda = tm;
            XSSFCellStyle ti = total(estilo(wb, negrito, PdfInstitucional.GELO));
            ti.setDataFormat(fmtInteiro);
            totalInteiro = ti;
        }

        private static XSSFFont fonte(XSSFWorkbook wb, int tamanho, boolean negrito, Color cor) {
            XSSFFont f = wb.createFont();
            f.setFontName("Calibri");
            f.setFontHeightInPoints((short) tamanho);
            f.setBold(negrito);
            f.setColor(new XSSFColor(cor, null));
            return f;
        }

        private static XSSFCellStyle estilo(XSSFWorkbook wb, XSSFFont fonte, Color fundo) {
            XSSFCellStyle s = wb.createCellStyle();
            s.setFont(fonte);
            s.setVerticalAlignment(VerticalAlignment.CENTER);
            if (fundo != null) {
                s.setFillForegroundColor(new XSSFColor(fundo, null));
                s.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            }
            return s;
        }

        private static XSSFCellStyle cabecalho(XSSFCellStyle s, HorizontalAlignment alinhamento) {
            s.setAlignment(alinhamento);
            s.setWrapText(true);
            s.setBorderBottom(BorderStyle.MEDIUM);
            s.setBottomBorderColor(new XSSFColor(PdfInstitucional.MARINHO, null));
            return s;
        }

        private static XSSFCellStyle linha(XSSFCellStyle s) {
            s.setBorderBottom(BorderStyle.THIN);
            s.setBottomBorderColor(new XSSFColor(PdfInstitucional.LINHA, null));
            return s;
        }

        private static XSSFCellStyle total(XSSFCellStyle s) {
            s.setBorderTop(BorderStyle.MEDIUM);
            s.setTopBorderColor(new XSSFColor(PdfInstitucional.MARINHO, null));
            return s;
        }
    }

    public byte[] gerar(RelatorioDto r, String emitidoPor) {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            Estilos e = new Estilos(wb);
            Sheet aba = wb.createSheet("Relatório");
            List<Coluna> colunas = r.colunas();
            // A ficha e o resumo usam a coluna A e mais duas, no mínimo, mesmo numa tabela estreita.
            int ultima = Math.max(colunas.size(), 3) - 1;

            int n = identificacao(aba, 0, r.titulo(), ultima, e);
            n = par(aba, n, "Período", r.periodo(), ultima, e);
            n = par(aba, n, "Filtros", r.filtrosAplicados().isEmpty()
                    ? "Nenhum: todas as áreas, congregações e agentes"
                    : String.join(" · ", r.filtrosAplicados().stream().map(f -> f.rotulo() + ": " + f.valor())
                    .toList()), ultima, e);
            n = par(aba, n, "Gerado em", FormatoBrasileiro.dataHora(r.geradoEm()), ultima, e);
            n = par(aba, n, "Emitido por", emitidoPor, ultima, e);
            n++;
            n = resumo(aba, n, r.resumo(), ultima, e);
            n++;

            celula(aba.createRow(n++), 0, "Detalhamento", e.secao);
            int linhaCabecalho = n;
            Row h = aba.createRow(n++);
            h.setHeightInPoints(22);
            for (int i = 0; i < colunas.size(); i++) {
                celula(h, i, colunas.get(i).titulo(), colunas.get(i).numerica() ? e.cabecalhoNumero : e.cabecalho);
            }
            if (r.linhas().isEmpty()) {
                celula(aba.createRow(n++), 0, SEM_REGISTROS, e.vazio);
            }
            for (Map<String, Object> linha : r.linhas()) {
                Row row = aba.createRow(n++);
                row.setHeightInPoints(18);
                for (int i = 0; i < colunas.size(); i++) {
                    valor(row.createCell(i), colunas.get(i), linha.get(colunas.get(i).chave()), e);
                }
            }
            Row total = aba.createRow(n);
            total.setHeightInPoints(20);
            totais(total, colunas, r.totais(), e);

            if (!r.linhas().isEmpty()) {
                aba.setAutoFilter(new CellRangeAddress(linhaCabecalho, linhaCabecalho + r.linhas().size(), 0,
                        colunas.size() - 1));
            }
            aba.createFreezePane(0, linhaCabecalho + 1);
            larguras(aba, colunas, r);
            impressao(aba, linhaCabecalho, colunas.size() > 6);
            if (r.historico() != null) historico(wb, r, e);
            wb.write(saida);
            return saida.toByteArray();
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }

    /** Igreja e secretaria, o título e uma linha em branco. */
    private static int identificacao(Sheet aba, int n, String titulo, int ultima, Estilos e) {
        mesclada(aba, n++, PdfInstitucional.IGREJA + " · " + PdfInstitucional.SECRETARIA, ultima, e.marca);
        Row t = mesclada(aba, n++, titulo, ultima, e.titulo);
        t.setHeightInPoints(26);
        return n + 1;
    }

    /** Rótulo na coluna A e valor nas colunas seguintes mescladas. */
    private static int par(Sheet aba, int n, String rotulo, String valor, int ultima, Estilos e) {
        Row row = aba.createRow(n);
        celula(row, 0, rotulo, e.rotulo);
        celula(row, 1, valor == null || valor.isBlank() ? "—" : valor, e.valor);
        for (int i = 2; i <= ultima; i++) row.createCell(i).setCellStyle(e.valor);
        if (ultima > 1) aba.addMergedRegion(new CellRangeAddress(n, n, 1, ultima));
        return n + 1;
    }

    /** "Resumo": os sete indicadores do recorte, um por linha (rótulo e valor), o total arrecadado primeiro. */
    private static int resumo(Sheet aba, int n, RelatorioDto.Resumo resumo, int ultima, Estilos e) {
        celula(aba.createRow(n++), 0, "Resumo", e.secao);
        Object[][] itens = {{"Total arrecadado", resumo.valor()}, {"Prestações", resumo.prestacoes()},
                {"Talões", resumo.taloes()}, {"Folhas", resumo.folhas()}, {"Agentes", resumo.agentes()},
                {"Congregações", resumo.congregacoes()}, {"Áreas", resumo.areas()}};
        for (Object[] item : itens) {
            Row row = aba.createRow(n);
            celula(row, 0, (String) item[0], e.resumoRotulo);
            Cell c = row.createCell(1);
            boolean dinheiro = item[1] instanceof BigDecimal;
            c.setCellValue(((Number) item[1]).doubleValue());
            c.setCellStyle(dinheiro ? e.resumoMoeda : e.resumoInteiro);
            if (dinheiro) row.setHeightInPoints(20);
            for (int i = 2; i <= ultima; i++) row.createCell(i).setCellStyle(e.resumoRotulo);
            if (ultima > 1) aba.addMergedRegion(new CellRangeAddress(n, n, 1, ultima));
            n++;
        }
        return n;
    }

    private static void totais(Row row, List<Coluna> colunas, Map<String, Object> totais, Estilos e) {
        for (int i = 0; i < colunas.size(); i++) {
            Coluna c = colunas.get(i);
            Cell cell = row.createCell(i);
            if (i == 0) {
                cell.setCellValue("Total");
                cell.setCellStyle(e.totalTexto);
            } else if (totais.containsKey(c.chave())) {
                cell.setCellValue(((Number) totais.get(c.chave())).doubleValue());
                cell.setCellStyle("moeda".equals(c.tipo()) ? e.totalMoeda : e.totalInteiro);
            } else {
                cell.setCellStyle(e.totalTexto);
            }
        }
    }

    private static void valor(Cell c, Coluna col, Object v, Estilos e) {
        if (v == null) {
            c.setCellStyle(e.texto);
            return;
        }
        switch (col.tipo()) {
            case "moeda" -> { c.setCellValue(((Number) v).doubleValue()); c.setCellStyle(e.moeda); }
            case "inteiro" -> { c.setCellValue(((Number) v).doubleValue()); c.setCellStyle(e.inteiro); }
            case "data" -> { c.setCellValue(LocalDate.parse(v.toString())); c.setCellStyle(e.data); }
            default -> { c.setCellValue(v.toString()); c.setCellStyle(e.texto); }
        }
    }

    /**
     * Largura de cada coluna pelo maior texto que ela mostra (título, valores já formatados e total), com folga,
     * entre 10 e 60 caracteres. A coluna A também cabe os rótulos da ficha e do resumo.
     */
    private static void larguras(Sheet aba, List<Coluna> colunas, RelatorioDto r) {
        for (int i = 0; i < colunas.size(); i++) {
            Coluna c = colunas.get(i);
            int maior = c.titulo().length();
            for (Map<String, Object> l : r.linhas()) {
                maior = Math.max(maior, RelatorioPdfDocument.formatar(c, l.get(c.chave())).length());
            }
            if (r.totais().containsKey(c.chave())) {
                maior = Math.max(maior, RelatorioPdfDocument.formatar(c, r.totais().get(c.chave())).length() + 1);
            }
            if (i == 0) maior = Math.max(maior, "Total arrecadado".length());
            aba.setColumnWidth(i, Math.min(60, Math.max(10, maior + 3)) * 256);
        }
        for (int i = colunas.size(); i < 3; i++) aba.setColumnWidth(i, 16 * 256);
    }

    /** A4 (paisagem para tabelas largas), ajustada à largura, com o cabeçalho da tabela em cada página. */
    private static void impressao(Sheet aba, int linhaCabecalho, boolean paisagem) {
        PrintSetup p = aba.getPrintSetup();
        p.setPaperSize(PrintSetup.A4_PAPERSIZE);
        p.setLandscape(paisagem);
        p.setFitWidth((short) 1);
        p.setFitHeight((short) 0);
        aba.setFitToPage(true);
        aba.setAutobreaks(true);
        aba.setHorizontallyCenter(true);
        aba.setRepeatingRows(new CellRangeAddress(linhaCabecalho, linhaCabecalho, -1, -1));
        aba.getFooter().setLeft("IEADPE Caruaru · Secretaria de Missões");
        aba.getFooter().setRight("Página &P de &N");
    }

    private static void historico(XSSFWorkbook wb, RelatorioDto r, Estilos e) {
        Sheet hist = wb.createSheet("Histórico mensal");
        var hm = r.historico();
        List<String> titulos = new ArrayList<>();
        titulos.add("Nome");
        titulos.addAll(hm.meses());
        titulos.add("Total");
        int ultima = titulos.size() - 1;
        int n = identificacao(hist, 0, r.titulo() + " — histórico mensal", ultima, e);
        n = par(hist, n, "Período", r.periodo(), ultima, e);
        n++;
        int linhaCabecalho = n;
        Row cab = hist.createRow(n++);
        cab.setHeightInPoints(22);
        for (int i = 0; i < titulos.size(); i++) {
            celula(cab, i, titulos.get(i), i == 0 ? e.cabecalho : e.cabecalhoNumero);
        }
        int maiorNome = "Total arrecadado".length();
        for (var l : hm.linhas()) {
            Row row = hist.createRow(n++);
            row.setHeightInPoints(18);
            celula(row, 0, l.rotulo(), e.texto);
            maiorNome = Math.max(maiorNome, l.rotulo().length());
            for (int i = 0; i < l.valores().size(); i++) {
                Cell c = row.createCell(i + 1);
                c.setCellValue(l.valores().get(i).doubleValue());
                c.setCellStyle(e.moeda);
            }
            Cell c = row.createCell(l.valores().size() + 1);
            c.setCellValue(l.total().doubleValue());
            c.setCellStyle(e.moeda);
        }
        Row tot = hist.createRow(n);
        tot.setHeightInPoints(20);
        celula(tot, 0, "Total", e.totalTexto);
        BigDecimal geral = BigDecimal.ZERO;
        for (int i = 0; i < hm.totais().size(); i++) {
            Cell c = tot.createCell(i + 1);
            c.setCellValue(hm.totais().get(i).doubleValue());
            c.setCellStyle(e.totalMoeda);
            geral = geral.add(hm.totais().get(i));
        }
        Cell g = tot.createCell(hm.totais().size() + 1);
        g.setCellValue(geral.doubleValue());
        g.setCellStyle(e.totalMoeda);
        hist.setColumnWidth(0, Math.min(60, maiorNome + 3) * 256);
        int moeda = Math.max(13, FormatoBrasileiro.moeda(geral).length() + 4);
        for (int i = 1; i < titulos.size(); i++) hist.setColumnWidth(i, moeda * 256);
        hist.createFreezePane(1, linhaCabecalho + 1);
        impressao(hist, linhaCabecalho, titulos.size() > 7);
    }

    private static Row mesclada(Sheet aba, int n, String texto, int ultima, CellStyle estilo) {
        Row row = aba.createRow(n);
        celula(row, 0, texto, estilo);
        if (ultima > 0) aba.addMergedRegion(new CellRangeAddress(n, n, 0, ultima));
        return row;
    }

    private static void celula(Row row, int i, String texto, CellStyle estilo) {
        Cell c = row.createCell(i);
        c.setCellValue(texto);
        if (estilo != null) c.setCellStyle(estilo);
    }
}
