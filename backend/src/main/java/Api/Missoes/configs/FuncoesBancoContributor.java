package Api.Missoes.configs;

import org.hibernate.boot.model.FunctionContributions;
import org.hibernate.boot.model.FunctionContributor;
import org.hibernate.type.StandardBasicTypes;

/**
 * Funções do banco usadas nas consultas JPQL e Criteria (registradas pelo ServiceLoader do Hibernate, arquivo
 * {@code META-INF/services/org.hibernate.boot.model.FunctionContributor}).
 *
 * <p>{@code f_sem_acento(texto)} (migração V13): texto em minúsculas e sem acentos, devolvido como {@code String}.
 * Registrada com o tipo de retorno para o Hibernate aceitar {@code f_sem_acento(campo) LIKE :padrao} nas consultas
 * dos relatórios e nas pesquisas (sem o registro, o tipo do resultado ficaria indefinido).</p>
 */
public class FuncoesBancoContributor implements FunctionContributor {

    @Override
    public void contributeFunctions(FunctionContributions contribuicoes) {
        contribuicoes.getFunctionRegistry().registerPattern("f_sem_acento", "f_sem_acento(?1)",
                contribuicoes.getTypeConfiguration().getBasicTypeRegistry().resolve(StandardBasicTypes.STRING));
    }
}
