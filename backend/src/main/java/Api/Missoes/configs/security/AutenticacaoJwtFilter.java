package Api.Missoes.configs.security;

import Api.Missoes.configs.observabilidade.RequisicaoIdFilter;
import Api.Missoes.exceptions.ErroRecordResponse;
import Api.Missoes.exceptions.GlobalExceptionHandler;
import tools.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.slf4j.MDC;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.transaction.TransactionException;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

/**
 * Implementação do filtro de autenticação JWT.
 *
 * <p>Esta classe estende {@link OncePerRequestFilter} para garantir que cada requisição HTTP seja filtrada
 * apenas uma vez. O objetivo é extrair, validar e processar o token JWT enviado pelo cliente.</p>
 *
 * <p>Se o token JWT for válido e o usuário continuar ATIVO, a autenticação é configurada no contexto de
 * segurança do Spring. Um usuário INATIVO ou BLOQUEADO depois da emissão do token perde o acesso
 * imediatamente.</p>
 *
 * <p>O filtro é instanciado dentro do {@code SecurityFilterChain} (não é um @Bean), para não ser
 * registrado uma segunda vez como filtro comum do servlet.</p>
 *
 * <p>Falha ao consultar o usuário no banco (banco fora do ar, conexão derrubada, pool sem conexão livre)
 * responde <b>503</b> com {@code Retry-After}, e não segue como "sem autenticação": antes, qualquer exceção virava
 * 401 e o front mandava todo mundo para o login a cada instabilidade do banco (auditoria do banco, BD-02).
 * Só token inválido, expirado, de credencial antiga ou de usuário inexistente/inativo continua em 401.</p>
 */
public class AutenticacaoJwtFilter extends OncePerRequestFilter {

    Logger logger = LogManager.getLogger(AutenticacaoJwtFilter.class);

    final TokenJwt tokenJwt;
    final UsuarioDetailsServiceImpl usuarioDetailsService;
    final ObjectMapper objectMapper;
    final SessoesEncerradas sessoesEncerradas;

    /**
     * Construtor para inicializar os serviços necessários para autenticação JWT.
     *
     * @param tokenJwt       Serviço para manipulação de JWT.
     * @param userDetailsService Serviço para carregar detalhes do usuário.
     * @param objectMapper   Serializa a resposta de erro (503/500) no formato padrão da API.
     */
    public AutenticacaoJwtFilter(TokenJwt tokenJwt, UsuarioDetailsServiceImpl userDetailsService, ObjectMapper objectMapper,
                                 SessoesEncerradas sessoesEncerradas) {
        this.tokenJwt = tokenJwt;
        this.usuarioDetailsService = userDetailsService;
        this.objectMapper = objectMapper;
        this.sessoesEncerradas = sessoesEncerradas;
    }

    /**
     * Executa a lógica de filtragem para cada requisição HTTP.
     *
     * @param request     Objeto {@link HttpServletRequest} da requisição HTTP.
     * @param response    Objeto {@link HttpServletResponse} para a resposta HTTP.
     * @param filterChain Objeto {@link FilterChain} para continuar a execução da requisição.
     * @throws ServletException Se ocorrer um erro relacionado ao servlet.
     * @throws IOException      Se ocorrer um erro de entrada/saída.
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        try {
            String jwtStr = getTokenHeader(request);
            var identidade = jwtStr != null ? tokenJwt.lerIdentidade(jwtStr) : Optional.<TokenJwt.IdentidadeToken>empty();
            if (identidade.isPresent()) {
                // Carrega o usuário pelo ID do token (o nome pode mudar e ser reutilizado por outra conta).
                UsuarioDetailsImpl userDetails = usuarioDetailsService.loadUserById(identidade.get().usuarioId());
                String username = userDetails.getUsername();

                // Token emitido antes de uma troca de senha, nome, perfil ou situação: não vale mais.
                if (userDetails.getVersaoCredencial() != identidade.get().versaoCredencial()) {
                    logger.warn("Token recusado: a credencial do usuário {} mudou depois da emissão.", username);
                }
                // Sessão encerrada por "Sair" neste aparelho ou aba (V28); as outras sessões do usuário seguem.
                else if (identidade.get().sessaoId() != null && sessoesEncerradas.encerrada(identidade.get().sessaoId())) {
                    logger.debug("Token recusado: a sessão do usuário {} foi encerrada (Sair).", username);
                }
                // Usuários INATIVO ou BLOQUEADO não são autenticados, mesmo com token ainda válido.
                else if (userDetails.isEnabled() && userDetails.isAccountNonLocked()) {
                    // Cria um objeto de autenticação com as credenciais e permissões do usuário
                    UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                            userDetails, null, userDetails.getAuthorities());
                    // Define os detalhes da autenticação com base na requisição
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    // Configura a autenticação no contexto do Spring Security
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                    // Usuário nas linhas de log desta requisição (removido no fim por RequisicaoIdFilter).
                    MDC.put(RequisicaoIdFilter.MDC_USUARIO, userDetails.getUsername());
                } else {
                    logger.warn("Token recusado: o usuário {} não está ativo.", username);
                }
            }
        } catch (UsernameNotFoundException e) {
            // Usuário do token excluído: segue sem autenticação (401 nas rotas protegidas).
            logger.warn("Token recusado: {}", e.getMessage());
        } catch (RuntimeException e) {
            SecurityContextHolder.clearContext();
            if (falhaDeAcessoAoBanco(e)) {
                // Não dá para saber se o token vale: o problema é do servidor, não do usuário (BD-02).
                logger.error("Banco indisponível ao verificar o token: {}", String.valueOf(e.getMessage()));
                responderErro(response, HttpStatus.SERVICE_UNAVAILABLE, GlobalExceptionHandler.MENSAGEM_BANCO_INDISPONIVEL);
                return;
            }
            logger.error("Erro inesperado ao verificar o token", e);
            responderErro(response, HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno no servidor. Tente novamente mais tarde.");
            return;
        }

        // Continua o processamento da requisição HTTP
        filterChain.doFilter(request, response);
    }

    /** Erro de acesso a dados: conexão, pool, transação, comando cancelado ou qualquer erro traduzido pelo Spring. */
    static boolean falhaDeAcessoAoBanco(Throwable e) {
        return e instanceof DataAccessException
                || e instanceof TransactionException
                || e instanceof jakarta.persistence.PersistenceException
                || GlobalExceptionHandler.falhaDeConexaoComBanco(e);
    }

    private void responderErro(HttpServletResponse response, HttpStatus status, String mensagem) throws IOException {
        response.setStatus(status.value());
        if (status == HttpStatus.SERVICE_UNAVAILABLE) {
            response.setHeader(HttpHeaders.RETRY_AFTER, "5");
        }
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        objectMapper.writeValue(response.getOutputStream(), new ErroRecordResponse(status.value(), mensagem, null));
    }

    /**
     * Obtém o token JWT do cabeçalho da requisição HTTP, sem o prefixo "Bearer ".
     *
     * @param request Objeto {@link HttpServletRequest} da requisição HTTP.
     * @return O token JWT extraído ou {@code null} se não estiver presente.
     */
    private String getTokenHeader(HttpServletRequest request) {
        String headerAuth = request.getHeader("Authorization");

        // Verifica se o cabeçalho contém um token válido com o prefixo "Bearer "
        if (StringUtils.hasText(headerAuth) && headerAuth.startsWith("Bearer ")) {
            return headerAuth.substring(7);
        }
        return null;
    }
}
