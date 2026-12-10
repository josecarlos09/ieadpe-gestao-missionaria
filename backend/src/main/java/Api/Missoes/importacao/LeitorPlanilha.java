package Api.Missoes.importacao;

import Api.Missoes.exceptions.RegraNegocioException;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lê a primeira aba de um .xlsx: o cabeçalho é a primeira linha com texto; linhas vazias são ignoradas. Datas viram
 * AAAA-MM-DD; números sem formatação de milhar. O número da linha é o mesmo que o usuário vê no Excel.
 */
public final class LeitorPlanilha {

    public static final int MAXIMO_LINHAS = 5000;

    public record Linha(int numero, Map<String, String> valores) {
    }

    public record Tabela(List<String> colunas, List<Linha> linhas) {
    }

    static {
        // O XML de uma aba com 5.000 linhas fica bem abaixo disto; acima, é planilha forjada
        // (bomba de compressão) e o leitor recusa antes de montar tudo na memória.
        org.apache.poi.openxml4j.util.ZipSecureFile.setMaxEntrySize(64L * 1024 * 1024);
    }

    private LeitorPlanilha() {
    }

    public static boolean pareceXlsx(byte[] bytes) {
        return bytes != null && bytes.length > 4 && bytes[0] == 'P' && bytes[1] == 'K';
    }

    public static Tabela ler(byte[] bytes) {
        if (!pareceXlsx(bytes)) {
            throw new RegraNegocioException("O arquivo não é uma planilha do Excel (.xlsx). Abra no Excel e salve "
                    + "como \"Pasta de Trabalho do Excel (.xlsx)\".");
        }
        try (Workbook wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
            if (wb.getNumberOfSheets() == 0) throw vazia();
            Sheet aba = wb.getSheetAt(0);
            DataFormatter formatador = new DataFormatter(java.util.Locale.ROOT);
            List<String> colunas = null;
            List<Integer> indices = new ArrayList<>();
            List<Linha> linhas = new ArrayList<>();
            for (Row row : aba) {
                if (colunas == null) {
                    List<String> titulos = new ArrayList<>();
                    List<Integer> idx = new ArrayList<>();
                    for (Cell c : row) {
                        String t = texto(c, formatador);
                        if (!t.isBlank()) {
                            String nome = t.strip();
                            while (titulos.contains(nome)) nome = nome + " (2)";
                            titulos.add(nome);
                            idx.add(c.getColumnIndex());
                        }
                    }
                    if (!titulos.isEmpty()) {
                        colunas = titulos;
                        indices = idx;
                    }
                    continue;
                }
                Map<String, String> valores = new LinkedHashMap<>();
                boolean algum = false;
                for (int i = 0; i < colunas.size(); i++) {
                    String v = texto(row.getCell(indices.get(i)), formatador).strip();
                    valores.put(colunas.get(i), v);
                    if (!v.isEmpty()) algum = true;
                }
                if (!algum) continue;
                if (linhas.size() >= MAXIMO_LINHAS) {
                    throw new RegraNegocioException("A planilha tem mais de " + MAXIMO_LINHAS
                            + " linhas. Divida em arquivos menores.");
                }
                linhas.add(new Linha(row.getRowNum() + 1, valores));
            }
            if (colunas == null) throw vazia();
            return new Tabela(colunas, linhas);
        } catch (RegraNegocioException e) {
            throw e;
        } catch (Exception e) {
            throw new RegraNegocioException("Não foi possível ler a planilha. Confira se o arquivo não está "
                    + "corrompido ou protegido por senha.");
        }
    }

    private static RegraNegocioException vazia() {
        return new RegraNegocioException("A planilha está vazia.");
    }

    private static String texto(Cell c, DataFormatter formatador) {
        if (c == null) return "";
        CellType tipo = c.getCellType() == CellType.FORMULA ? c.getCachedFormulaResultType() : c.getCellType();
        if (tipo == CellType.NUMERIC) {
            if (DateUtil.isCellDateFormatted(c)) {
                return c.getLocalDateTimeCellValue().toLocalDate().toString();
            }
            double v = c.getNumericCellValue();
            if (v == Math.rint(v) && Math.abs(v) < 1e15) {
                // Número de talão com formato de zeros ("0000" mostra 0457): o texto é o que a pessoa vê.
                String formato = c.getCellStyle().getDataFormatString();
                if (formato != null && formato.matches("0{2,}") && v >= 0) {
                    return String.format("%0" + formato.length() + "d", (long) v);
                }
                return String.valueOf((long) v);
            }
            return java.math.BigDecimal.valueOf(v).stripTrailingZeros().toPlainString();
        }
        if (tipo == CellType.BOOLEAN) return c.getBooleanCellValue() ? "sim" : "não";
        if (tipo == CellType.STRING) return c.getStringCellValue();
        return formatador.formatCellValue(c);
    }
}
