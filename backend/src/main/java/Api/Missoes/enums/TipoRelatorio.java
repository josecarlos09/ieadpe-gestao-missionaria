package Api.Missoes.enums;

import java.util.Arrays;
import java.util.Optional;

/** Relatórios oferecidos; o identificador vai na URL (/relatorios/{identificador}). */
public enum TipoRelatorio {
    ARRECADACAO_PERIODO("arrecadacao-periodo", "Arrecadação por período"),
    POR_AGENTE("por-agente", "Arrecadação por agente"),
    POR_AREA("por-area", "Arrecadação por área"),
    POR_CONGREGACAO("por-congregacao", "Arrecadação por congregação"),
    POR_TALAO("por-talao", "Arrecadação por talão"),
    GERAL("geral", "Relatório geral de Caruaru");

    private final String identificador;
    private final String titulo;

    TipoRelatorio(String identificador, String titulo) {
        this.identificador = identificador;
        this.titulo = titulo;
    }

    public String identificador() {
        return identificador;
    }

    public String titulo() {
        return titulo;
    }

    public static Optional<TipoRelatorio> de(String identificador) {
        return Arrays.stream(values()).filter(t -> t.identificador.equals(identificador)).findFirst();
    }
}
