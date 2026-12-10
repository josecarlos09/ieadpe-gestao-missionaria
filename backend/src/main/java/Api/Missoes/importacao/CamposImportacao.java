package Api.Missoes.importacao;

import java.text.Normalizer;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Campos de cada tipo de importação e os nomes de coluna reconhecidos automaticamente. Enquanto as planilhas reais
 * da coordenação não chegam (pendência P1), os sinônimos cobrem os nomes mais comuns; o usuário sempre pode
 * escolher a coluna na tela de mapeamento.
 */
public final class CamposImportacao {

    public record Campo(String chave, String rotulo, boolean obrigatorio, String exemplo, List<String> sinonimos) {
    }

    private static final Map<String, List<Campo>> CAMPOS = new LinkedHashMap<>();

    static {
        CAMPOS.put("AGENTES", List.of(
                new Campo("nome", "Nome", true, "Maria da Silva", List.of("nome", "nome do agente", "agente",
                        "agente missionario", "nome completo", "missionario")),
                new Campo("congregacao", "Congregação", true, "Templo Central", List.of("congregacao", "igreja",
                        "congregacao do agente")),
                new Campo("area", "Área", true, "Área 1", List.of("area", "setor", "regiao", "area de atuacao")),
                new Campo("cpf", "CPF", false, "", List.of("cpf", "documento")),
                new Campo("telefone", "Telefone", false, "(81) 99999-0000", List.of("telefone", "celular", "fone",
                        "whatsapp", "contato")),
                new Campo("email", "E-mail", false, "", List.of("email", "e-mail", "correio eletronico")),
                new Campo("observacoes", "Observações", false, "", List.of("observacoes", "observacao", "obs"))));
        CAMPOS.put("TALOES", List.of(
                new Campo("numero", "Número do talão", true, "0457", List.of("numero", "numero do talao", "talao",
                        "n do talao", "no do talao", "n", "no", "nº", "nº do talao", "codigo")),
                new Campo("valorFace", "Valor da folha", true, "10", List.of("valor", "valor da folha", "valor de face",
                        "valor do talao", "face", "valor unitario")),
                new Campo("agente", "Agente (entrega)", false, "Maria da Silva", List.of("agente", "nome do agente",
                        "agente missionario", "entregue a", "com o agente", "missionario")),
                new Campo("observacoes", "Observações", false, "", List.of("observacoes", "observacao", "obs"))));
        CAMPOS.put("PRESTACOES", List.of(
                new Campo("data", "Data da prestação", true, "05/12/2026", List.of("data", "data da prestacao",
                        "data da prestacao de contas", "dia", "data de entrega", "data do recebimento")),
                new Campo("talao", "Número do talão", true, "0457", List.of("talao", "numero do talao", "numero",
                        "n do talao", "no do talao", "nº do talao", "nº", "n")),
                new Campo("valorFace", "Valor da folha", true, "10", List.of("valor da folha", "valor", "valor de face",
                        "face", "valor unitario", "valor do talao")),
                new Campo("agente", "Agente", true, "Maria da Silva", List.of("agente", "nome do agente",
                        "agente missionario", "nome", "missionario")),
                new Campo("folhas", "Folhas vendidas", true, "3", List.of("folhas", "folhas vendidas", "quantidade",
                        "qtd", "qtde", "quantidade de folhas", "vendidas")),
                new Campo("total", "Total (conferência)", false, "30,00", List.of("total", "valor total", "arrecadado",
                        "valor recebido", "recebido")),
                new Campo("finalizado", "Talão acabou (sim/não)", false, "não", List.of("finalizado", "acabou",
                        "talao finalizado", "finalizou", "encerrado"))));
    }

    private CamposImportacao() {
    }

    public static boolean tipoValido(String tipo) {
        return CAMPOS.containsKey(tipo);
    }

    public static List<Campo> de(String tipo) {
        return CAMPOS.get(tipo);
    }

    /** Sugere a coluna de cada campo pelo nome do cabeçalho (sem acento, maiúsculas e pontuação). */
    public static Map<String, String> sugerir(String tipo, List<String> colunas) {
        Map<String, String> m = new LinkedHashMap<>();
        java.util.Set<String> usadas = new java.util.HashSet<>();
        for (Campo c : de(tipo)) {
            for (String sin : c.sinonimos()) {
                String alvo = normalizar(sin);
                String achada = colunas.stream().filter(col -> !usadas.contains(col))
                        .filter(col -> normalizar(col).equals(alvo)).findFirst().orElse(null);
                if (achada != null) {
                    m.put(c.chave(), achada);
                    usadas.add(achada);
                    break;
                }
            }
        }
        return m;
    }

    public static String normalizar(String s) {
        if (s == null) return "";
        String semAcento = Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return semAcento.toLowerCase(Locale.ROOT).replace('º', 'o').replaceAll("[^a-z0-9@ -]", " ")
                .replaceAll("\\s+", " ").strip();
    }
}
