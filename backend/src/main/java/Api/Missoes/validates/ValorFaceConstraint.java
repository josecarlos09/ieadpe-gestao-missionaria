package Api.Missoes.validates;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/** Valor de face do talão: somente R$ 2, 10, 20, 50 ou 100. */
@Documented
@Constraint(validatedBy = ValorFaceConstraintImpl.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface ValorFaceConstraint {

    String message() default "Valor do talão deve ser R$ 2, 10, 20, 50 ou 100.";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
