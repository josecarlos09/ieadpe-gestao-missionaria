package Api.Missoes.exceptions;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;
import org.springframework.web.bind.annotation.*;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Cada exceção de domínio e de infraestrutura vira o status HTTP e o corpo {@link ErroRecordResponse} esperados.
 */
class GlobalExceptionHandlerTest {

    record Entrada(@NotBlank(message = "O nome é obrigatório.") String nome) {
    }

    @RestController
    @RequestMapping("/teste")
    static class ControllerDeTeste {
        @GetMapping("/nao-encontrado")
        void naoEncontrado() {
            throw new NotFoundException("Usuário não encontrado.");
        }

        @GetMapping("/regra")
        void regra() {
            throw new RegraNegocioException("Regra violada.");
        }

        @GetMapping("/duplicidade")
        void duplicidade() {
            throw new DuplicidadeException("login", "Já existe um usuário com este login.");
        }

        @GetMapping("/conflito")
        void conflito() {
            throw new ConflitoEstadoException("O sistema precisa de pelo menos um ADMIN ativo.");
        }

        @GetMapping("/permissao")
        void permissao() {
            throw new PermissaoNegadaException("Você não pode alterar o próprio perfil ou situação.");
        }

        @GetMapping("/tentativas")
        void tentativas() {
            throw new TentativasExcedidasException(600);
        }

        @GetMapping("/versao")
        void versao() {
            throw new VersaoDesatualizadaException("usuário", 2L, 3L);
        }

        @GetMapping("/bloqueio")
        void bloqueio() {
            throw new CannotAcquireLockException("lock");
        }

        @GetMapping("/banco")
        void banco() {
            throw new DataAccessResourceFailureException("conexão recusada 10.0.0.5");
        }

        @GetMapping("/inesperado")
        void inesperado() {
            throw new RuntimeException("segredo interno NullPointer em Classe.metodo");
        }

        @PostMapping("/validacao")
        void validacao(@RequestBody @Valid Entrada entrada) {
        }
    }

    MockMvc mvc;

    @BeforeEach
    void preparar() {
        LocalValidatorFactoryBean validador = new LocalValidatorFactoryBean();
        validador.afterPropertiesSet();
        mvc = MockMvcBuilders.standaloneSetup(new ControllerDeTeste())
                .setControllerAdvice(new GlobalExceptionHandler())
                .setValidator(validador)
                .build();
    }

    @Test
    void naoEncontrado404() throws Exception {
        mvc.perform(get("/teste/nao-encontrado")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.codigoErro").value(404))
                .andExpect(jsonPath("$.mensagemErro").value("Usuário não encontrado."));
    }

    @Test
    void regraDeNegocio422() throws Exception {
        mvc.perform(get("/teste/regra")).andExpect(status().isUnprocessableContent())
                .andExpect(jsonPath("$.codigoErro").value(422));
    }

    @Test
    void duplicidade409ComCampo() throws Exception {
        mvc.perform(get("/teste/duplicidade")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detalhesErro.login").value("Já existe um usuário com este login."));
    }

    @Test
    void conflitoDeEstado409() throws Exception {
        mvc.perform(get("/teste/conflito")).andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensagemErro").value("O sistema precisa de pelo menos um ADMIN ativo."));
    }

    @Test
    void permissaoNegada403() throws Exception {
        mvc.perform(get("/teste/permissao")).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.codigoErro").value(403));
    }

    @Test
    void tentativasExcedidas429ComRetryAfter() throws Exception {
        mvc.perform(get("/teste/tentativas")).andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "600"));
    }

    @Test
    void versaoDesatualizada412() throws Exception {
        mvc.perform(get("/teste/versao")).andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.detalhesErro.versaoAtual").value("3"));
    }

    @Test
    void registroBloqueado409() throws Exception {
        mvc.perform(get("/teste/bloqueio")).andExpect(status().isConflict());
    }

    @Test
    void bancoIndisponivel503SemDetalhe() throws Exception {
        mvc.perform(get("/teste/banco")).andExpect(status().isServiceUnavailable())
                .andExpect(content().string(not(containsString("10.0.0.5"))));
    }

    @Test
    void erroInesperadoNaoVazaDetalhe() throws Exception {
        mvc.perform(get("/teste/inesperado")).andExpect(status().isInternalServerError())
                .andExpect(content().string(not(containsString("segredo interno"))))
                .andExpect(jsonPath("$.mensagemErro").value("Erro interno no servidor. Tente novamente mais tarde."));
    }

    @Test
    void validacao400ComCampo() throws Exception {
        mvc.perform(post("/teste/validacao").contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\" \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detalhesErro.nome").value("O nome é obrigatório."));
    }

    @Test
    void jsonMalformado400() throws Exception {
        mvc.perform(post("/teste/validacao").contentType(MediaType.APPLICATION_JSON).content("{nome:"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.codigoErro").value(400));
    }
}
