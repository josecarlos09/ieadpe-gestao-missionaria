package Api.Missoes.exceptions;

import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;

import org.springframework.http.HttpHeaders;
import tools.jackson.databind.exc.InvalidFormatException;
import jakarta.persistence.EntityNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import net.kaczmarzyk.spring.data.jpa.utils.Converter;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.TransientDataAccessResourceException;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.BindException;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Classe responsável pelo tratamento global de exceções da aplicação.
 *
 * Utiliza o mecanismo de tratamento centralizado do Spring MVC,
 * por meio da anotação {@link ControllerAdvice}, permitindo capturar
 * exceções lançadas pelos controllers e retornar respostas padronizadas.
 *
 * Todos os erros da API (inclusive 401 e 403 gerados pelo Spring Security,
 * ver {@code AutenticacaoEntryPointImpl} e {@code AccessDeniedHandlerImpl})
 * são devolvidos no formato único {@link ErroRecordResponse}:
 * <pre>{ "codigoErro": 400, "mensagemErro": "...", "detalhesErro": { "campo": "mensagem" } }</pre>
 *
 */
@ControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger logger = LogManager.getLogger(GlobalExceptionHandler.class);

    // Enums que podem aparecer nos filtros dinâmicos (@Spec), usados para informar os valores permitidos
    // quando o filtro recebe um valor inválido (issue #4).
    private static final List<Class<? extends Enum<?>>> ENUMS_DOS_FILTROS = List.of(
            PerfilUsuario.class, StatusUsuario.class, OperacaoAuditoria.class,
            Api.Missoes.enums.SituacaoAgente.class, Api.Missoes.enums.SituacaoTalao.class);

    // Tipos inteiros dos DTOs (quantidades): valor fracionário é recusado, não truncado.
    private static final Set<Class<?>> TIPOS_INTEIROS = Set.of(Integer.class, int.class, Long.class, long.class,
            Short.class, short.class);

    // Restrições únicas do banco -> mensagem para o usuário (nomes das migrações).
    private static final Map<String, String> MENSAGENS_RESTRICOES = Map.of(
            "uk_usuario_login", "Já existe um usuário com este login.");

    /**
     * Monta a resposta padronizada.
     *
     * <p>O Content-Type é fixado em JSON (issue #2): com o tipo definido explicitamente, o Spring não tenta
     * negociar com o cabeçalho Accept. Antes, uma requisição com {@code Accept: application/pdf} que caía
     * em erro ficava sem corpo.</p>
     */
    private ResponseEntity<ErroRecordResponse> resposta(HttpStatus status, String mensagem, Map<String, String> detalhes) {
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .body(new ErroRecordResponse(status.value(), mensagem, detalhes));
    }

    /**
     * Recurso não encontrado (NotFoundException ou EntityNotFoundException) → HTTP 404.
     */
    @ExceptionHandler({NotFoundException.class, EntityNotFoundException.class})
    public ResponseEntity<ErroRecordResponse> trataNotFoundException(RuntimeException ex) {
        return resposta(HttpStatus.NOT_FOUND, ex.getMessage(), null);
    }

    /**
     * Rota inexistente → HTTP 404.
     */
    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<ErroRecordResponse> handleNoResourceFound(NoResourceFoundException ex) {
        return resposta(HttpStatus.NOT_FOUND, "Recurso não encontrado: /" + ex.getResourcePath(), null);
    }

    /**
     * Erros de validação dos dados recebidos (Bean Validation e validações customizadas) → HTTP 400.
     *
     * Captura {@link BindException} e sua subclasse MethodArgumentNotValidException, de modo que
     * os erros de anotação e os de regra de negócio (nome/CPF já usados) saem no mesmo formato.
     * Os erros são organizados em um Map, associando o nome de cada campo à respectiva mensagem.
     */
    @ExceptionHandler(BindException.class)
    public ResponseEntity<ErroRecordResponse> manipulaExceptionDeValidacao(BindException ex) {

        // Mantém a ordem dos campos e não sobrescreve a primeira mensagem de cada campo.
        Map<String, String> erros = new LinkedHashMap<>();

        ex.getBindingResult().getAllErrors().forEach(error -> {
            // FieldError representa erros associados a campos específicos.
            // Caso não seja um FieldError, utiliza o nome do objeto validado.
            String nomeCampo = error instanceof FieldError fieldError ? fieldError.getField() : error.getObjectName();
            erros.putIfAbsent(nomeCampo, error.getDefaultMessage());
        });

        return resposta(HttpStatus.BAD_REQUEST, "Erro de validação nos campos enviados", erros);
    }

    /**
     * Violações de restrição em parâmetros de método (@Validated em service/controller) → HTTP 400.
     */
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ErroRecordResponse> handleConstraintViolation(ConstraintViolationException ex) {
        Map<String, String> erros = new LinkedHashMap<>();
        ex.getConstraintViolations().forEach(v -> erros.putIfAbsent(v.getPropertyPath().toString(), v.getMessage()));
        return resposta(HttpStatus.BAD_REQUEST, "Erro de validação nos campos enviados", erros);
    }

    /**
     * Validação de parâmetros de controller (Spring 6.1+) → HTTP 400.
     */
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ErroRecordResponse> handleHandlerMethodValidation(HandlerMethodValidationException ex) {
        Map<String, String> erros = new LinkedHashMap<>();
        ex.getParameterValidationResults().forEach(resultado -> {
            String parametro = resultado.getMethodParameter().getParameterName();
            resultado.getResolvableErrors().forEach(erro ->
                    erros.putIfAbsent(parametro != null ? parametro : "parametro", erro.getDefaultMessage()));
        });
        return resposta(HttpStatus.BAD_REQUEST, "Erro de validação nos parâmetros enviados", erros);
    }

    /**
     * Erros durante a leitura e desserialização do JSON → HTTP 400.
     *
     * Possui tratamento específico para valores inválidos em campos Enum,
     * informando ao cliente os valores permitidos.
     */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ErroRecordResponse> handleInvalidFormatException(HttpMessageNotReadableException exception) {

        Map<String, String> erros = new LinkedHashMap<>();

        if (exception.getCause() instanceof InvalidFormatException invalidFormatException) {

            // Identifica o campo que recebeu o valor inválido.
            String fieldName = invalidFormatException.getPath().isEmpty() ? "campo"
                    : invalidFormatException.getPath()
                    .get(invalidFormatException.getPath().size() - 1)
                    .getPropertyName();

            if (invalidFormatException.getTargetType() == String.class) {
                // Texto com o caractere NUL (TextoEntradaDeserializer): recusado antes de chegar ao banco.
                erros.put(fieldName, "O campo '" + fieldName + "' contém o caractere de controle NUL (\\u0000), "
                        + "que não é permitido.");
                return resposta(HttpStatus.BAD_REQUEST,
                        "Requisição inválida: o caractere de controle NUL (\\u0000) não é permitido em textos.", erros);
            } else if (invalidFormatException.getTargetType() != null
                    && invalidFormatException.getTargetType().isEnum()) {

                // Recupera os valores disponíveis no Enum. Exemplo: [ATIVA, INATIVA, ESGOTADA].
                erros.put(fieldName, String.format("O valor fornecido para '%s' não é válido. Valores permitidos: %s",
                        fieldName, Arrays.toString(invalidFormatException.getTargetType().getEnumConstants())));
            } else if (TIPOS_INTEIROS.contains(invalidFormatException.getTargetType())) {
                // Quantidades são inteiras: 1.7 é recusado em vez de virar 1 (spring.jackson accept-float-as-int: false).
                erros.put(fieldName, "O campo '" + fieldName + "' aceita somente números inteiros (sem casas decimais). "
                        + "Valor recebido: " + invalidFormatException.getValue());
            } else {
                erros.put(fieldName, "O valor fornecido para '" + fieldName + "' possui formato inválido.");
            }

        } else {
            erros.put("dados", "Não foi possível interpretar os dados enviados.");
        }

        return resposta(HttpStatus.BAD_REQUEST, "Erro de leitura. Informação incorreta.", erros);
    }

    /**
     * Parâmetro de URL/consulta com tipo inválido (UUID malformado, enum inexistente, data inválida) → HTTP 400.
     */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ErroRecordResponse> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        String mensagem = "O valor '" + ex.getValue() + "' não é válido para o parâmetro '" + ex.getName() + "'.";
        Class<?> tipo = ex.getRequiredType();
        if (tipo != null && tipo.isEnum()) {
            mensagem += " Valores permitidos: " + Arrays.toString(tipo.getEnumConstants());
        }
        return resposta(HttpStatus.BAD_REQUEST, "Parâmetro inválido.", Map.of(ex.getName(), mensagem));
    }

    /**
     * Parâmetro de consulta obrigatório ausente (ex.: inicio/fim dos relatórios) → HTTP 400.
     */
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ErroRecordResponse> handleMissingParameter(MissingServletRequestParameterException ex) {
        return resposta(HttpStatus.BAD_REQUEST, "Parâmetro obrigatório ausente.",
                Map.of(ex.getParameterName(), "O parâmetro '" + ex.getParameterName() + "' é obrigatório."));
    }

    /**
     * Ordenação (sort) ou filtro com campo inexistente → HTTP 400.
     */
    @ExceptionHandler(PropertyReferenceException.class)
    public ResponseEntity<ErroRecordResponse> handlePropertyReference(PropertyReferenceException ex) {
        return resposta(HttpStatus.BAD_REQUEST, "Campo de ordenação ou filtro inválido: " + ex.getPropertyName(), null);
    }

    /**
     * Uso inválido da camada de dados (normalmente sort/filtro inválido encapsulado pelo Spring Data) → HTTP 400.
     */
    @ExceptionHandler(InvalidDataAccessApiUsageException.class)
    public ResponseEntity<ErroRecordResponse> handleInvalidDataAccess(InvalidDataAccessApiUsageException ex,
                                                                      HttpServletRequest request) {
        if (ex.getCause() instanceof PropertyReferenceException propertyReferenceException) {
            return handlePropertyReference(propertyReferenceException);
        }
        // Filtro com valor inválido (enum, número, data ou UUID): o Spring Data encapsula a exceção lançada pelo @Spec.
        if (ex.getCause() instanceof Converter.ValueRejectedException valueRejectedException) {
            return handleFiltroInvalido(valueRejectedException, request);
        }
        logger.warn("Parâmetro de consulta inválido: {}", ex.getMessage());
        return resposta(HttpStatus.BAD_REQUEST, "Parâmetro de consulta inválido.", null);
    }

    /**
     * Filtro dinâmico (@Spec) com valor inválido, por exemplo {@code GET /usuarios?status=XYZ} → HTTP 400.
     *
     * <p>Os filtros enum usam {@code onTypeMismatch = OnTypeMismatch.EXCEPTION} em {@code SpecificationsTemplate}
     * (antes devolviam 200 com página vazia). A resposta informa os valores permitidos do enum.</p>
     *
     * <p>Os filtros numéricos, de data e de UUID também usam {@code EXCEPTION}: {@code ?valorMinimo=abc},
     * {@code ?desde=xx} respondem 400 com o nome do filtro
     * (antes devolviam 200 com lista vazia, e o front-end mostrava "nenhum resultado").</p>
     */
    @ExceptionHandler(Converter.ValueRejectedException.class)
    public ResponseEntity<ErroRecordResponse> handleFiltroInvalido(Converter.ValueRejectedException ex,
                                                                   HttpServletRequest request) {
        String valor = ex.getRejectedValue();
        String mensagemOriginal = ex.getMessage() != null ? ex.getMessage() : "";
        String filtroDaRequisicao = filtroComValor(request, valor);

        for (Class<? extends Enum<?>> tipo : ENUMS_DOS_FILTROS) {
            // Mensagem da biblioteca: "could not find value XYZ for enum class StatusUsuario".
            if (mensagemOriginal.endsWith("enum class " + tipo.getSimpleName())) {
                // O nome do filtro é o nome do enum com a inicial minúscula (StatusUsuario -> statusUsuario).
                String filtro = Character.toLowerCase(tipo.getSimpleName().charAt(0)) + tipo.getSimpleName().substring(1);
                return resposta(HttpStatus.BAD_REQUEST, "Filtro inválido.", Map.of(filtro,
                        "O valor '" + valor + "' não é válido para o filtro '" + filtro + "'. Valores permitidos: "
                                + Arrays.toString(tipo.getEnumConstants())));
            }
        }
        String filtro = filtroDaRequisicao != null ? filtroDaRequisicao : "filtro";
        return resposta(HttpStatus.BAD_REQUEST, "Filtro inválido.",
                Map.of(filtro, "O valor '" + valor + "' não é válido para o filtro '" + filtro
                        + "'. Use número (ex.: 10.50), data AAAA-MM-DD ou UUID, conforme o filtro."));
    }

    // Nome do parâmetro da requisição que recebeu o valor recusado (a biblioteca não informa o nome do filtro).
    private static String filtroComValor(HttpServletRequest request, String valor) {
        if (request == null || valor == null) {
            return null;
        }
        for (Map.Entry<String, String[]> parametro : request.getParameterMap().entrySet()) {
            if (Arrays.asList(parametro.getValue()).contains(valor)) {
                return parametro.getKey();
            }
        }
        return null;
    }

    /**
     * Permissão negada na camada de serviço (ex.: usuário alterando o próprio perfil) → HTTP 403.
     */
    @ExceptionHandler(PermissaoNegadaException.class)
    public ResponseEntity<ErroRecordResponse> handlePermissaoNegada(PermissaoNegadaException ex) {
        return resposta(HttpStatus.FORBIDDEN, ex.getMessage(), ex.getCamposBloqueados());
    }

    /**
     * Argumentos ilegais → HTTP 400.
     */
    /**
     * Relatório com período ou número de linhas acima do limite configurado → HTTP 400 (auditoria M-03).
     */
    @ExceptionHandler(RelatorioLimiteException.class)
    public ResponseEntity<ErroRecordResponse> handleRelatorioLimite(RelatorioLimiteException ex) {
        return resposta(HttpStatus.BAD_REQUEST, ex.getMessage(), ex.getDetalhes());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ErroRecordResponse> handleIllegalArgumentException(IllegalArgumentException ex) {
        return resposta(HttpStatus.BAD_REQUEST, "Argumento ilegal: " + ex.getMessage(), null);
    }

    /**
     * Operação incompatível com o estado atual do recurso → HTTP 409.
     */
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<ErroRecordResponse> handleIllegalStateException(IllegalStateException ex) {
        return resposta(HttpStatus.CONFLICT, "Estado ilegal: " + ex.getMessage(), null);
    }

    /**
     * Duas operações alteraram o mesmo registro ao mesmo tempo (ex.: vendas simultâneas da mesma cesta) → HTTP 409.
     */
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ErroRecordResponse> handleOptimisticLock(ObjectOptimisticLockingFailureException ex,
                                                                   jakarta.servlet.http.HttpServletRequest request) {
        logger.warn("Conflito de concorrência: {}", ex.getMessage());
        // BD-08: quem mandou If-Match leu uma versão que deixou de ser a atual no meio da gravação — é o mesmo caso
        // do 412 (a checagem do If-Match e a do @Version no commit respondiam códigos diferentes para o mesmo fato).
        if (request != null && request.getHeader(HttpHeaders.IF_MATCH) != null) {
            return resposta(HttpStatus.PRECONDITION_FAILED, MENSAGEM_CONFLITO_CONCORRENCIA, null);
        }
        return resposta(HttpStatus.CONFLICT, MENSAGEM_CONFLITO_CONCORRENCIA, null);
    }

    /**
     * BD-09: rota de alteração chamada sem {@code If-Match} → HTTP 428 (Precondition Required).
     */
    /** Venda, pagamento ou estorno sem {@code Idempotency-Key} → HTTP 428 (auditoria pré-deploy C-2). */
    @ExceptionHandler(VersaoObrigatoriaException.class)
    public ResponseEntity<ErroRecordResponse> handleVersaoObrigatoria(VersaoObrigatoriaException ex) {
        return resposta(HttpStatus.PRECONDITION_REQUIRED, ex.getMessage(), null);
    }

    /**
     * BD-03: o registro está bloqueado por outra operação há mais que o lock_timeout (ou houve deadlock) → HTTP 409.
     * A operação foi desfeita; repetir em seguida normalmente funciona.
     */
    @ExceptionHandler({org.springframework.dao.PessimisticLockingFailureException.class,
            jakarta.persistence.PessimisticLockException.class, jakarta.persistence.LockTimeoutException.class})
    public ResponseEntity<ErroRecordResponse> handleBloqueio(Exception ex) {
        logger.warn("Registro bloqueado por outra operação: {}", ex.getMessage());
        return bloqueado();
    }

    /**
     * BD-03: comando SQL cancelado pelo statement_timeout → HTTP 503 (a operação foi desfeita).
     */
    @ExceptionHandler({org.springframework.dao.QueryTimeoutException.class, jakarta.persistence.QueryTimeoutException.class})
    public ResponseEntity<ErroRecordResponse> handleTempoEsgotado(Exception ex) {
        return tempoEsgotado(ex);
    }

    private ResponseEntity<ErroRecordResponse> bloqueado() {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .header(HttpHeaders.RETRY_AFTER, "2")
                .body(new ErroRecordResponse(HttpStatus.CONFLICT.value(), MENSAGEM_REGISTRO_BLOQUEADO, null));
    }

    private ResponseEntity<ErroRecordResponse> tempoEsgotado(Throwable ex) {
        logger.error("Comando SQL cancelado por tempo esgotado: {}", String.valueOf(ex.getMessage()));
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, "5")
                .body(new ErroRecordResponse(HttpStatus.SERVICE_UNAVAILABLE.value(), MENSAGEM_TEMPO_ESGOTADO, null));
    }

    /** SQLState de bloqueio não obtido (55P03) ou deadlock (40P01) em algum ponto da cadeia de causas. */
    static boolean bloqueioNaoObtido(Throwable ex) {
        return sqlStateNaCadeia(ex, "55P03", "40P01");
    }

    /** SQLState de comando cancelado por statement_timeout (57014). */
    static boolean comandoCancelado(Throwable ex) {
        return sqlStateNaCadeia(ex, "57014");
    }

    private static boolean sqlStateNaCadeia(Throwable ex, String... estados) {
        for (Throwable causa = ex; causa != null; causa = causa.getCause() == causa ? null : causa.getCause()) {
            if (causa instanceof java.sql.SQLException sql && sql.getSQLState() != null) {
                for (String estado : estados) {
                    if (estado.equals(sql.getSQLState())) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    /**
     * If-Match com versão desatualizada → HTTP 412: o registro mudou depois de ser lido e nada foi gravado.
     */
    @ExceptionHandler(VersaoDesatualizadaException.class)
    public ResponseEntity<ErroRecordResponse> handleVersaoDesatualizada(VersaoDesatualizadaException ex) {
        Map<String, String> detalhes = new LinkedHashMap<>();
        detalhes.put("versaoEnviada", String.valueOf(ex.getVersaoEnviada()));
        detalhes.put("versaoAtual", String.valueOf(ex.getVersaoAtual()));
        return resposta(HttpStatus.PRECONDITION_FAILED, ex.getMessage(), detalhes);
    }

    /**
     * Regra de negócio violada (ex.: venda para cliente BLOQUEADO) → HTTP 422.
     */
    @ExceptionHandler(RegraNegocioException.class)
    public ResponseEntity<ErroRecordResponse> handleRegraNegocio(RegraNegocioException ex) {
        return resposta(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage(), null);
    }

    /**
     * Operação incompatível com o estado atual (ex.: excluir venda ENTREGUE, cancelar duas vezes) → HTTP 409.
     */
    @ExceptionHandler(ConflitoEstadoException.class)
    public ResponseEntity<ErroRecordResponse> handleConflitoEstado(ConflitoEstadoException ex) {
        return resposta(HttpStatus.CONFLICT, ex.getMessage(), null);
    }

    /**
     * Dado que já pertence a outro registro (CPF ou celular de outro cliente) → HTTP 409, com o campo em detalhesErro.
     */
    @ExceptionHandler(DuplicidadeException.class)
    public ResponseEntity<ErroRecordResponse> handleDuplicidade(DuplicidadeException ex) {
        return resposta(HttpStatus.CONFLICT, ex.getMessage(), Map.of(ex.getCampo(), ex.getMessage()));
    }

    /**
     * Violações de integridade dos dados no banco (UNIQUE, NOT NULL, FOREIGN KEY) → HTTP 409.
     * Resposta genérica para não expor detalhes da estrutura do banco.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErroRecordResponse> handleDataIntegrityViolationException(DataIntegrityViolationException ex) {
        String causa = String.valueOf(ex.getMostSpecificCause().getMessage());
        logger.warn("Violação de integridade: {}", causa);
        // Cadastros simultâneos passam pela verificação do service ao mesmo tempo; o índice único
        // do banco barra o segundo. A mensagem diz qual dado já existe.
        for (Map.Entry<String, String> restricao : MENSAGENS_RESTRICOES.entrySet()) {
            if (causa.contains(restricao.getKey())) {
                return resposta(HttpStatus.CONFLICT, restricao.getValue(), null);
            }
        }
        return resposta(HttpStatus.CONFLICT, "Violação de integridade de dados.", null);
    }

    /**
     * Login bloqueado por excesso de tentativas → HTTP 429 com {@code Retry-After} (segundos).
     */
    @ExceptionHandler(TentativasExcedidasException.class)
    public ResponseEntity<ErroRecordResponse> handleTentativasExcedidas(TentativasExcedidasException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(ex.getSegundosParaNovaTentativa()))
                .contentType(MediaType.APPLICATION_JSON)
                .body(new ErroRecordResponse(HttpStatus.TOO_MANY_REQUESTS.value(), ex.getMessage(), null));
    }

    /**
     * Falha de autenticação no login → HTTP 401.
     */
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ErroRecordResponse> handleAuthenticationException(AuthenticationException ex) {
        // Banco fora do ar durante o login (27/11/2026, visto no teste do Docker): o Spring Security embrulha a
        // falha de conexão em InternalAuthenticationServiceException. Não é senha errada: 503, como o resto da API.
        if (falhaDeConexaoComBanco(ex)) {
            return bancoIndisponivel(ex);
        }
        String mensagem;
        if (ex instanceof BadCredentialsException) {
            mensagem = "Login ou senha inválidos.";
        } else if (ex instanceof DisabledException) {
            mensagem = "Usuário inativo. Procure a coordenação.";
        } else if (ex instanceof LockedException) {
            mensagem = "Usuário bloqueado. Procure a coordenação.";
        } else {
            mensagem = "Falha na autenticação.";
        }
        return resposta(HttpStatus.UNAUTHORIZED, mensagem, null);
    }

    /**
     * Acesso negado por falta de permissão → HTTP 403.
     */
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ErroRecordResponse> handleAccessDenied(AccessDeniedException ex) {
        return resposta(HttpStatus.FORBIDDEN, "Acesso negado: seu perfil não tem permissão para esta operação.", null);
    }

    /**
     * Método HTTP não suportado pela rota → HTTP 405.
     */
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ErroRecordResponse> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        return resposta(HttpStatus.METHOD_NOT_ALLOWED, "Método " + ex.getMethod() + " não suportado nesta rota.", null);
    }

    /**
     * Content-Type não suportado → HTTP 415.
     */
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<ErroRecordResponse> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
        return resposta(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Tipo de conteúdo não suportado. Use application/json.", null);
    }

    /**
     * Qualquer outra exceção não prevista → HTTP 500, sem expor detalhes internos.
     */
    /** Mensagem do 409 de concorrência (bloqueio otimista): outro usuário gravou o registro primeiro. */
    public static final String MENSAGEM_CONFLITO_CONCORRENCIA =
            "Registro alterado por outro usuário, recarregue. Nada foi gravado: recarregue os dados e repita a operação.";

    /** Mensagem do 503 quando a comunicação com o banco cai no meio da operação. */
    public static final String MENSAGEM_REGISTRO_BLOQUEADO =
            "O registro está sendo alterado por outra operação neste momento. Nada foi gravado: tente de novo em instantes.";

    public static final String MENSAGEM_TEMPO_ESGOTADO =
            "A operação demorou mais que o permitido e foi cancelada pelo banco. Nada foi gravado: tente de novo.";

    public static final String MENSAGEM_BANCO_INDISPONIVEL =
            "Serviço temporariamente indisponível: falha de comunicação com o banco de dados. "
                    + "A operação foi desfeita por completo e nada foi gravado. Tente novamente em instantes.";

    /**
     * Banco fora do ar, conexão derrubada ou pool sem conexão livre → HTTP 503 (com Retry-After).
     * A transação em andamento é desfeita pelo próprio banco (a conexão morre sem COMMIT).
     */
    @ExceptionHandler({CannotCreateTransactionException.class, DataAccessResourceFailureException.class,
            TransientDataAccessResourceException.class})
    public ResponseEntity<ErroRecordResponse> handleBancoIndisponivel(Exception ex) {
        return bancoIndisponivel(ex);
    }

    private ResponseEntity<ErroRecordResponse> bancoIndisponivel(Throwable ex) {
        logger.error("Banco de dados indisponível durante a requisição: {}", String.valueOf(ex.getMessage()));
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, "5")
                .body(new ErroRecordResponse(HttpStatus.SERVICE_UNAVAILABLE.value(), MENSAGEM_BANCO_INDISPONIVEL, null));
    }

    /**
     * A queda da conexão nem sempre chega como DataAccessResourceFailureException: no COMMIT ela vem como
     * TransactionSystemException/JpaSystemException. Procura na cadeia de causas um erro de conexão
     * (SQLState classe 08, encerramento pelo administrador 57P01..57P03, JDBCConnectionException ou timeout do pool).
     */
    public static boolean falhaDeConexaoComBanco(Throwable ex) {
        for (Throwable causa = ex; causa != null; causa = causa.getCause() == causa ? null : causa.getCause()) {
            if (causa instanceof org.hibernate.exception.JDBCConnectionException
                    || causa instanceof java.sql.SQLTransientConnectionException
                    || causa instanceof java.sql.SQLNonTransientConnectionException
                    || causa instanceof CannotCreateTransactionException
                    || causa instanceof DataAccessResourceFailureException) {
                return true;
            }
            if (causa instanceof java.sql.SQLException sql && sql.getSQLState() != null
                    && (sql.getSQLState().startsWith("08") || sql.getSQLState().startsWith("57P"))) {
                return true;
            }
            // Conexão que caiu no meio da transação: o ROLLBACK/COMMIT falha e substitui o erro original
            // ("Unable to rollback against JDBC Connection" -> "Connection is closed", sem SQLState).
            if (causa instanceof org.hibernate.TransactionException
                    && causa.getCause() instanceof java.sql.SQLException) {
                return true;
            }
            if (causa instanceof java.sql.SQLException && causa.getMessage() != null
                    && (causa.getMessage().contains("Connection is closed")
                    || causa.getMessage().contains("connection has been closed"))) {
                return true;
            }
        }
        return false;
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErroRecordResponse> handleException(Exception ex) {
        // Bloqueio e tempo esgotado podem chegar embrulhados (JpaSystemException, TransactionSystemException...).
        if (bloqueioNaoObtido(ex)) {
            logger.warn("Registro bloqueado por outra operação: {}", ex.getMessage());
            return bloqueado();
        }
        if (comandoCancelado(ex)) {
            return tempoEsgotado(ex);
        }
        if (falhaDeConexaoComBanco(ex)) {
            return bancoIndisponivel(ex);
        }
        // Exceções do próprio Spring MVC que já carregam um status HTTP (406, 413, ...) mantêm esse status.
        if (ex instanceof ErrorResponse errorResponse) {
            HttpStatus status = HttpStatus.resolve(errorResponse.getStatusCode().value());
            if (status != null && status.is4xxClientError()) {
                String detalhe = errorResponse.getBody().getDetail();
                return resposta(status, detalhe != null ? detalhe : status.getReasonPhrase(), null);
            }
        }
        logger.error("Erro inesperado ao processar a requisição", ex);
        return resposta(HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno no servidor. Tente novamente mais tarde.", null);
    }
}
