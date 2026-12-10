package Api.Missoes.validates;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.math.BigDecimal;
import java.util.List;

public class ValorFaceConstraintImpl implements ConstraintValidator<ValorFaceConstraint, BigDecimal> {

    public static final List<BigDecimal> VALORES = List.of(new BigDecimal("2"), new BigDecimal("10"),
            new BigDecimal("20"), new BigDecimal("50"), new BigDecimal("100"));

    @Override
    public boolean isValid(BigDecimal valor, ConstraintValidatorContext context) {
        return valor == null || VALORES.stream().anyMatch(v -> v.compareTo(valor) == 0);
    }
}
