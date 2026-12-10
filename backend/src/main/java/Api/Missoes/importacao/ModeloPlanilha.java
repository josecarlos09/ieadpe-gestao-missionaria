package Api.Missoes.importacao;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;

/** Planilha-modelo de cada tipo: cabeçalho na primeira aba e as instruções na segunda. */
public final class ModeloPlanilha {

    private ModeloPlanilha() {
    }

    public static byte[] gerar(String tipo) {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            Sheet dados = wb.createSheet("Dados");
            Sheet ajuda = wb.createSheet("Instruções");
            CellStyle cab = wb.createCellStyle();
            Font negrito = wb.createFont();
            negrito.setBold(true);
            cab.setFont(negrito);
            Row h = dados.createRow(0);
            ajuda.createRow(0).createCell(0).setCellValue("Preencha a aba Dados a partir da linha 2. Campos com * são "
                    + "obrigatórios. Datas no formato dd/mm/aaaa.");
            int i = 0;
            for (CamposImportacao.Campo c : CamposImportacao.de(tipo)) {
                Cell cell = h.createCell(i);
                cell.setCellValue(c.rotulo());
                cell.setCellStyle(cab);
                dados.setColumnWidth(i, 24 * 256);
                Row r = ajuda.createRow(i + 2);
                r.createCell(0).setCellValue(c.rotulo() + (c.obrigatorio() ? " *" : ""));
                r.createCell(1).setCellValue(c.exemplo().isEmpty() ? "" : "Ex.: " + c.exemplo());
                i++;
            }
            ajuda.setColumnWidth(0, 30 * 256);
            ajuda.setColumnWidth(1, 30 * 256);
            dados.createFreezePane(0, 1);
            wb.write(saida);
            return saida.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
