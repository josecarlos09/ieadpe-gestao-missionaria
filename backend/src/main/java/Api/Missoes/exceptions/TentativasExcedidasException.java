package Api.Missoes.exceptions;

/**
 * Login temporariamente bloqueado por excesso de tentativas com senha errada (VUL-04).
 *
 * <p>O {@link GlobalExceptionHandler} a converte em HTTP 429 (Too Many Requests) com o cabeçalho
 * {@code Retry-After} em segundos.</p>
 */
public class TentativasExcedidasException extends RuntimeException {

    private final long segundosParaNovaTentativa;

    public TentativasExcedidasException(long segundosParaNovaTentativa) {
        super("Muitas tentativas de login com senha incorreta. Tente novamente em "
                + Math.max(1, (segundosParaNovaTentativa + 59) / 60) + " minuto(s).");
        this.segundosParaNovaTentativa = segundosParaNovaTentativa;
    }

    public long getSegundosParaNovaTentativa() {
        return segundosParaNovaTentativa;
    }
}
