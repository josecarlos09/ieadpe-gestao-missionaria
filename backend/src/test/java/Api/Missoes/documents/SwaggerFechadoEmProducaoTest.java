package Api.Missoes.documents;

import Api.Missoes.suporte.IntegracaoBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** No perfil padrão (prod) o contrato da API e o Swagger UI não são publicados. */
class SwaggerFechadoEmProducaoTest extends IntegracaoBase {

    @Autowired
    MockMvc mvc;

    @Test
    void contratoNaoPublicado() throws Exception {
        mvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
    }
}
