package Api.Missoes.importacao;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;

import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

class LeitorPlanilhaTest {

    @Test
    void numeroComFormatoDeZerosMantemOsZerosAEsquerda() throws Exception {
        byte[] bytes;
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream saida = new ByteArrayOutputStream()) {
            Sheet aba = wb.createSheet();
            aba.createRow(0).createCell(0).setCellValue("Número");
            aba.getRow(0).createCell(1).setCellValue("Valor");
            CellStyle zeros = wb.createCellStyle();
            zeros.setDataFormat(wb.createDataFormat().getFormat("0000"));
            Row linha = aba.createRow(1);
            linha.createCell(0).setCellValue(457);
            linha.getCell(0).setCellStyle(zeros);
            linha.createCell(1).setCellValue(10);
            wb.write(saida);
            bytes = saida.toByteArray();
        }

        LeitorPlanilha.Tabela tabela = LeitorPlanilha.ler(bytes);

        assertThat(tabela.linhas().get(0).valores()).containsEntry("Número", "0457").containsEntry("Valor", "10");
    }
}
