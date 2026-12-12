package Api.Missoes.utils;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/**
 * Formatação brasileira usada nos documentos (PDF, Excel) e nas mensagens: R$ 1.234,56, 1.234 e 31/12/2026. Um
 * lugar só, para tela de relatório, PDF e e-mail escreverem os números do mesmo jeito.
 */
public final class FormatoBrasileiro {

    public static final Locale PT_BR = Locale.of("pt", "BR");
    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final DateTimeFormatter DATA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy 'às' HH:mm");

    private FormatoBrasileiro() {
    }

    /** "R$ 1.234,56", com espaço comum (o NumberFormat põe um espaço inquebrável que algumas fontes não têm). */
    public static String moeda(BigDecimal valor) {
        return NumberFormat.getCurrencyInstance(PT_BR).format(valor).replace('\u00A0', ' ').replace('\u202F', ' ');
    }

    public static String inteiro(long valor) {
        return NumberFormat.getIntegerInstance(PT_BR).format(valor);
    }

    public static String data(LocalDate data) {
        return DATA.format(data);
    }

    public static String dataHora(LocalDateTime momento) {
        return DATA_HORA.format(momento);
    }
}
