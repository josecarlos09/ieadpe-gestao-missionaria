package Api.Missoes.documents;

import Api.Missoes.dtos.RelatorioDto;
import Api.Missoes.dtos.RelatorioDto.Coluna;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

/** Planilha do relatório: cabeçalho institucional, filtros, tabela com tipos reais (número, data) e total. */
@Component
public class RelatorioExcelDocument {

    public byte[] gerar(RelatorioDto r, String emitidoPor) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            Sheet aba = wb.createSheet("Relatório");
            DataFormat formatos = wb.createDataFormat();
            Font negrito = wb.createFont();
            negrito.setBold(true);
            Font branco = wb.createFont();
            branco.setBold(true);
            branco.setColor(IndexedColors.WHITE.getIndex());

            CellStyle titulo = wb.createCellStyle();
            Font grande = wb.createFont();
            grande.setBold(true);
            grande.setFontHeightInPoints((short) 14);
            titulo.setFont(grande);
            CellStyle cabecalho = wb.createCellStyle();
            cabecalho.setFont(branco);
            cabecalho.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            cabecalho.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            CellStyle moeda = wb.createCellStyle();
            moeda.setDataFormat(formatos.getFormat("\"R$\" #,##0.00"));
            CellStyle inteiro = wb.createCellStyle();
            inteiro.setDataFormat(formatos.getFormat("#,##0"));
            CellStyle data = wb.createCellStyle();
            data.setDataFormat(formatos.getFormat("dd/mm/yyyy"));
            CellStyle totalTexto = wb.createCellStyle();
            totalTexto.setFont(negrito);
            totalTexto.setBorderTop(BorderStyle.MEDIUM);
            CellStyle totalMoeda = wb.createCellStyle();
            totalMoeda.cloneStyleFrom(moeda);
            totalMoeda.setFont(negrito);
            totalMoeda.setBorderTop(BorderStyle.MEDIUM);
            CellStyle totalInteiro = wb.createCellStyle();
            totalInteiro.cloneStyleFrom(inteiro);
            totalInteiro.setFont(negrito);
            totalInteiro.setBorderTop(BorderStyle.MEDIUM);

            List<Coluna> colunas = r.colunas();
            int n = 0;
            linhaTexto(aba, n++, CabecalhoInstitucional.IGREJA + " — " + CabecalhoInstitucional.DEPARTAMENTO, null);
            linhaTexto(aba, n++, r.titulo(), titulo);
            linhaTexto(aba, n++, r.filtros(), null);
            linhaTexto(aba, n++, "Gerado em " + DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").format(r.geradoEm())
                    + " por " + emitidoPor, null);
            n++;
            int cabecalhoLinha = n;
            Row h = aba.createRow(n++);
            for (int i = 0; i < colunas.size(); i++) {
                Cell c = h.createCell(i);
                c.setCellValue(colunas.get(i).titulo());
                c.setCellStyle(cabecalho);
            }
            for (Map<String, Object> linha : r.linhas()) {
                Row row = aba.createRow(n++);
                for (int i = 0; i < colunas.size(); i++) {
                    Coluna col = colunas.get(i);
                    Object v = linha.get(col.chave());
                    Cell c = row.createCell(i);
                    if (v == null) continue;
                    switch (col.tipo()) {
                        case "moeda" -> { c.setCellValue(((Number) v).doubleValue()); c.setCellStyle(moeda); }
                        case "inteiro" -> { c.setCellValue(((Number) v).doubleValue()); c.setCellStyle(inteiro); }
                        case "data" -> { c.setCellValue(LocalDate.parse(v.toString())); c.setCellStyle(data); }
                        default -> c.setCellValue(v.toString());
                    }
                }
            }
            Row total = aba.createRow(n);
            for (int i = 0; i < colunas.size(); i++) {
                Coluna col = colunas.get(i);
                Cell c = total.createCell(i);
                if (i == 0) {
                    c.setCellValue("Total");
                    c.setCellStyle(totalTexto);
                } else if (r.totais().containsKey(col.chave())) {
                    c.setCellValue(((Number) r.totais().get(col.chave())).doubleValue());
                    c.setCellStyle("moeda".equals(col.tipo()) ? totalMoeda : totalInteiro);
                } else {
                    c.setCellStyle(totalTexto);
                }
            }
            if (!r.linhas().isEmpty()) {
                aba.setAutoFilter(new CellRangeAddress(cabecalhoLinha, n - 1, 0, colunas.size() - 1));
            }
            aba.createFreezePane(0, cabecalhoLinha + 1);
            for (int i = 0; i < colunas.size(); i++) {
                aba.setColumnWidth(i, "texto".equals(colunas.get(i).tipo()) ? 34 * 256 : 16 * 256);
            }
            wb.write(saida);
            return saida.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static void linhaTexto(Sheet aba, int n, String texto, CellStyle estilo) {
        Cell c = aba.createRow(n).createCell(0);
        c.setCellValue(texto);
        if (estilo != null) c.setCellStyle(estilo);
    }
}
