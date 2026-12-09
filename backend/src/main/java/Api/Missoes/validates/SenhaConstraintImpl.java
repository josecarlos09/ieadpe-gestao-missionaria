package Api.Missoes.validates;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.regex.Pattern;

public class SenhaConstraintImpl implements ConstraintValidator<SenhaConstraint, String> {

    private static final Pattern SENHA = Pattern.compile("^(?=.*\\p{L})(?=.*\\d)\\S{8,72}$");

    /** Mesma regra fora do Bean Validation (carga inicial do ADMIN). */
    public static boolean valida(String senha) {
        return senha != null && SENHA.matcher(senha).matches();
    }

    @Override
    public boolean isValid(String senha, ConstraintValidatorContext context) {
        // Ausência é tratada por @NotBlank no DTO; aqui só a força da senha.
        return senha == null || valida(senha);
    }
}
