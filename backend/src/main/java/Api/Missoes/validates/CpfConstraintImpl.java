package Api.Missoes.validates;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class CpfConstraintImpl implements ConstraintValidator<CpfConstraint, String> {

    /** Só os dígitos; {@code null} para vazio. */
    public static String somenteDigitos(String cpf) {
        if (cpf == null || cpf.isBlank()) {
            return null;
        }
        return cpf.replaceAll("\\D", "");
    }

    public static boolean valido(String cpf) {
        String d = somenteDigitos(cpf);
        if (d == null) {
            return true;
        }
        if (!d.matches("\\d{11}") || d.chars().distinct().count() == 1) {
            return false;
        }
        for (int k = 9; k < 11; k++) {
            int soma = 0;
            for (int i = 0; i < k; i++) {
                soma += (d.charAt(i) - '0') * (k + 1 - i);
            }
            int resto = (soma * 10) % 11;
            if ((resto == 10 ? 0 : resto) != d.charAt(k) - '0') {
                return false;
            }
        }
        return true;
    }

    @Override
    public boolean isValid(String cpf, ConstraintValidatorContext context) {
        if (cpf != null && !cpf.isBlank() && !cpf.matches("[0-9.\\-\\s]+")) {
            return false;
        }
        return valido(cpf);
    }
}
