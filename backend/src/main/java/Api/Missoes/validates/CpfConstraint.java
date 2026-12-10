package Api.Missoes.validates;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/** CPF válido (dígitos verificadores), com ou sem máscara. Vazio ou nulo é aceito: o CPF é opcional. */
@Documented
@Constraint(validatedBy = CpfConstraintImpl.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface CpfConstraint {

    String message() default "CPF inválido.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
