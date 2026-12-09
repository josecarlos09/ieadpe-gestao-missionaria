package Api.Missoes.validates;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.*;

/**
 * Regra de senha: pelo menos 8 e no máximo 72 caracteres, com ao menos uma letra e um número, sem espaços.
 *
 * <p>Mais simples que a da referência (10-20 caracteres com maiúscula, minúscula e especial) porque os agentes
 * missionários também usam o sistema; 72 é o limite do BCrypt.</p>
 */
@Documented
@Constraint(validatedBy = SenhaConstraintImpl.class)
@Target({ElementType.METHOD, ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface SenhaConstraint {

    String MENSAGEM = "A senha deve ter pelo menos 8 caracteres, com letras e números.";

    String message() default MENSAGEM;

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
