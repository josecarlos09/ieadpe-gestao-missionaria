package Api.Missoes.configs.observabilidade;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatNoException;

class RequisicaoIdFilterTest {

    private final RequisicaoIdFilter filtro = new RequisicaoIdFilter(2000);

    private String executar(String cabecalhoRecebido) throws Exception {
        MockHttpServletRequest requisicao = new MockHttpServletRequest("GET", "/missoes/usuarios/me");
        if (cabecalhoRecebido != null) {
            requisicao.addHeader(RequisicaoIdFilter.CABECALHO, cabecalhoRecebido);
        }
        MockHttpServletResponse resposta = new MockHttpServletResponse();
        filtro.doFilter(requisicao, resposta, new MockFilterChain());
        return resposta.getHeader(RequisicaoIdFilter.CABECALHO);
    }

    @Test
    void semCabecalhoGeraUuid() throws Exception {
        String id = executar(null);
        assertThatNoException().isThrownBy(() -> UUID.fromString(id));
    }

    @Test
    void cabecalhoValidoEDevolvido() throws Exception {
        assertThat(executar("abc-123")).isEqualTo("abc-123");
    }

    @Test
    void cabecalhoComCaracteresDeControleESubstituido() throws Exception {
        String id = executar("abc\r\nSet-Cookie: x=1");
        assertThat(id).doesNotContain("Set-Cookie");
        assertThatNoException().isThrownBy(() -> UUID.fromString(id));
    }
}
