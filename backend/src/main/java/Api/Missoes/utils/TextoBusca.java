package Api.Missoes.utils;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Normalização do texto digitado nas pesquisas (26/11/2026): minúsculas e sem acentos, a mesma regra da função
 * {@code f_sem_acento} do banco (V13). Assim "jose carlos", "JOSÉ CARLOS" e "José Carlos" são a mesma pesquisa.
 */
public final class TextoBusca {

    private static final Pattern MARCAS = Pattern.compile("\\p{M}+");
    private static final Pattern ESPACOS = Pattern.compile("\\s+");

    private TextoBusca() {
    }

    /** Minúsculas e sem acentos ("Ção" → "cao"). {@code null} continua {@code null}. */
    public static String semAcento(String texto) {
        if (texto == null) {
            return null;
        }
        String decomposto = Normalizer.normalize(texto, Normalizer.Form.NFD);
        return MARCAS.matcher(decomposto).replaceAll("").toLowerCase(Locale.ROOT);
    }

    /** Palavras do texto já normalizadas, sem vazias ("  José   Carlos " → [jose, carlos]). */
    public static List<String> palavras(String texto) {
        if (texto == null || texto.isBlank()) {
            return List.of();
        }
        return Arrays.stream(ESPACOS.split(semAcento(texto).trim())).filter(p -> !p.isEmpty()).toList();
    }

    /**
     * Padrão "contém" do LIKE para uma palavra já normalizada, com {@code %}, {@code _} e o próprio caractere de
     * escape protegidos por {@code escape} (a palavra "50%" procura o texto "50%", não "50 seguido de qualquer coisa").
     */
    public static String contem(String palavra, char escape) {
        String e = String.valueOf(escape);
        return "%" + palavra.replace(e, e + e).replace("%", e + "%").replace("_", e + "_") + "%";
    }

    /**
     * Padrão único para as consultas dos relatórios ({@code f_sem_acento(campo) LIKE :padrao ESCAPE '!'}): as palavras
     * na ordem digitada, com qualquer texto entre elas ("jose pereira" → {@code %jose%pereira%}). Sem texto: {@code %}.
     */
    public static String padraoRelatorio(String texto) {
        List<String> palavras = palavras(texto);
        if (palavras.isEmpty()) {
            return "%";
        }
        StringBuilder padrao = new StringBuilder("%");
        for (String palavra : palavras) {
            padrao.append(palavra.replace("!", "!!").replace("%", "!%").replace("_", "!_")).append('%');
        }
        return padrao.toString();
    }
}
