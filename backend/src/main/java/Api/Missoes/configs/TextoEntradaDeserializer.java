package Api.Missoes.configs;

import tools.jackson.core.JsonParser;
import tools.jackson.databind.BeanProperty;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.deser.std.StdScalarDeserializer;
import tools.jackson.databind.deser.jdk.StringDeserializer;
import tools.jackson.databind.exc.InvalidFormatException;

import java.util.Locale;

/**
 * Desserializador global de textos do corpo JSON (vale para todos os DTOs, sem anotação campo a campo):
 * <ul>
 *   <li>recusa o caractere NUL (U+0000) com 400 e mensagem clara: o PostgreSQL não aceita esse
 *   caractere em colunas de texto, e antes ele chegava ao banco e virava um 409 genérico;</li>
 *   <li>remove espaços (e outros brancos Unicode) das pontas, antes da validação e da gravação.
 *   Campos de senha não são alterados: espaços fazem parte da senha.</li>
 * </ul>
 */
public class TextoEntradaDeserializer extends StdScalarDeserializer<String> {

    public static final char NUL = '\u0000';

    private final boolean aparar;

    public TextoEntradaDeserializer() {
        this(true);
    }

    private TextoEntradaDeserializer(boolean aparar) {
        super(String.class);
        this.aparar = aparar;
    }

    @Override
    public ValueDeserializer<?> createContextual(DeserializationContext ctxt, BeanProperty propriedade) {
        boolean campoDeSenha = propriedade != null
                && propriedade.getName().toLowerCase(Locale.ROOT).contains("senha");
        return campoDeSenha ? new TextoEntradaDeserializer(false) : this;
    }

    @Override
    public String deserialize(JsonParser parser, DeserializationContext ctxt) {
        String valor = StringDeserializer.instance.deserialize(parser, ctxt);
        if (valor == null) {
            return null;
        }
        if (valor.indexOf(NUL) >= 0) {
            throw InvalidFormatException.from(parser,
                    "O texto contém o caractere de controle NUL (\\u0000), que não é permitido.", valor, String.class);
        }
        return aparar ? valor.strip() : valor;
    }
}
