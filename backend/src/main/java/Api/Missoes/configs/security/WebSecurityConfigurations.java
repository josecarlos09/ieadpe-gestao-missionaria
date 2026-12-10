package Api.Missoes.configs.security;

import Api.Missoes.configs.observabilidade.RequisicaoIdFilter;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.CredentialsExpiredException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

/**
 * Segurança da API: JWT sem estado, regras de rota por perfil e respostas 401/403 no formato padrão.
 *
 * <h2>Permissões por perfil (Fase 1)</h2>
 * <pre>
 * Rota                                   ADMIN/PASTOR/COORDENACAO/FINANCEIRO   AGENTE
 * POST /autenticacao/login               público
 * POST /autenticacao/logout              sim                                    sim
 * GET  /usuarios/me                      sim                                    sim
 * PUT  /usuarios/me/senha                sim                                    sim
 * /usuarios/** (demais rotas)            sim                                    -
 * GET  /auditoria/**                     sim                                    -
 * POST/PUT/PATCH/DELETE /auditoria/**    ninguém (trilha somente leitura)
 * GET  /actuator/health/**               público (sem detalhes)
 * /actuator/** (métricas, prometheus)    sim                                    -
 * </pre>
 *
 * <p>As regras de serviço (ninguém altera o próprio perfil ou situação; sempre um ADMIN ativo) ficam em
 * {@code UsuarioServiceImpl}, para não depender só desta configuração.</p>
 */
@Configuration
@EnableMethodSecurity // Habilita segurança baseada em métodos (roles)
@EnableWebSecurity // Habilita configurações de segurança do Spring Security
public class WebSecurityConfigurations {

    // Lista de endpoints que não precisam de autenticação.
    // O context-path (/missoes) não entra na comparação, por isso não é listado aqui.
    private static final String[] ROTAS_PUBLICAS = {
            "/autenticacao/login",
            "/autenticacao/recuperacao",
            "/autenticacao/recuperacao/**",
            "/swagger-ui/**",
            "/swagger-ui.html",
            "/v3/api-docs/**"
    };

    // Injeção de dependência via construtor
    private final UsuarioDetailsServiceImpl usuarioDetailsService;
    private final AutenticacaoEntryPointImpl autenticacaoEntryPoint;
    private final TokenJwt tokenJwt;
    private final AccessDeniedHandlerImpl accessDeniedHandler;
    private final tools.jackson.databind.ObjectMapper objectMapper;
    private final SessoesEncerradas sessoesEncerradas;

    // Origens do frontend autorizadas no CORS (propriedade aplicacao.cors.allowed-origins / CORS_ALLOWED_ORIGINS).
    private final List<String> origensPermitidas;

    //Construtor para injeção das dependências necessárias para a segurança.
    public WebSecurityConfigurations(UsuarioDetailsServiceImpl usuarioDetailsService,
                                     AutenticacaoEntryPointImpl authenticationEntryPoint,
                                     TokenJwt tokenJwt,
                                     AccessDeniedHandlerImpl accessDeniedHandler,
                                     tools.jackson.databind.ObjectMapper objectMapper,
                                     SessoesEncerradas sessoesEncerradas,
                                     @Value("${aplicacao.cors.allowed-origins}") List<String> origensPermitidas) {
        this.usuarioDetailsService = usuarioDetailsService;
        this.autenticacaoEntryPoint = authenticationEntryPoint;
        this.tokenJwt = tokenJwt;
        this.accessDeniedHandler = accessDeniedHandler;
        this.objectMapper = objectMapper;
        this.sessoesEncerradas = sessoesEncerradas;
        this.origensPermitidas = origensPermitidas;
    }

    /**
     * Configuração da cadeia de filtros de segurança.
     */
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity httpSecurity) throws Exception {
        httpSecurity
                // CORS tratado pelo Spring Security usando o bean corsConfigurationSource (inclui o preflight OPTIONS)
                .cors(Customizer.withDefaults())
                // Desabilita CSRF: API REST stateless autenticada por token no cabeçalho
                .csrf(AbstractHttpConfigurer::disable)
                // API stateless com JWT: sem formulário de login e sem autenticação básica
                .formLogin(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .sessionManagement((session) -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS) // Define a política de sessão sem estado (JWT)
                )
                // Configuração de tratamento de exceções (401 e 403 no formato padrão de erro)
                .exceptionHandling((exception) -> exception
                        .authenticationEntryPoint(autenticacaoEntryPoint) // Define o EntryPoint para erros de autenticação
                        .accessDeniedHandler(accessDeniedHandler) // Define o handler para acessos negados
                )
                // Definição das regras de autorização por perfil
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll() // Permite acesso a páginas de erro
                        // PDFs em streaming terminam num despacho ASYNC, sem o filtro JWT: a autorização já foi feita
                        // na requisição original. Sem isto o acesso era negado DEPOIS do 200 e a conexão HTTP caía (BD-04).
                        .dispatcherTypeMatchers(DispatcherType.ASYNC).permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll() // Preflight do CORS
                        .requestMatchers(ROTAS_PUBLICAS).permitAll() // Endpoints permitidos sem autenticação
                        .requestMatchers(HttpMethod.POST, "/autenticacao/logout").hasAnyRole(Perfis.TODOS)
                        .requestMatchers(HttpMethod.GET, "/usuarios/me").hasAnyRole(Perfis.TODOS)
                        .requestMatchers(HttpMethod.PUT, "/usuarios/me/senha").hasAnyRole(Perfis.TODOS)
                        .requestMatchers("/usuarios", "/usuarios/**").hasAnyRole(Perfis.ADMINISTRATIVOS)
                        .requestMatchers("/areas", "/areas/**", "/congregacoes", "/congregacoes/**",
                                "/agentes", "/agentes/**", "/taloes", "/taloes/**", "/prestacoes", "/prestacoes/**", "/painel",
                                "/painel/**", "/relatorios", "/relatorios/**").hasAnyRole(Perfis.ADMINISTRATIVOS)
                        .requestMatchers("/emails", "/emails/**", "/importacoes", "/importacoes/**")
                        .hasAnyRole(Perfis.ADMINISTRATIVOS)
                        .requestMatchers("/me", "/me/**").hasRole(Perfis.AGENTE)
                        .requestMatchers(HttpMethod.GET, "/auditoria", "/auditoria/**").hasAnyRole(Perfis.ADMINISTRATIVOS)
                        .requestMatchers("/auditoria", "/auditoria/**").denyAll()
                        .requestMatchers(HttpMethod.GET, "/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/**").hasAnyRole(Perfis.ADMINISTRATIVOS)
                        .anyRequest().authenticated()
                );

        // Adiciona o filtro JWT antes do UsernamePasswordAuthenticationFilter
        httpSecurity.addFilterBefore(new AutenticacaoJwtFilter(tokenJwt, usuarioDetailsService, objectMapper, sessoesEncerradas), UsernamePasswordAuthenticationFilter.class);
        return httpSecurity.build();
    }

    /**
     * Configuração de CORS usada pelo Spring Security.
     *
     * <p>Inclui PATCH (necessário para atualizar fichas), retira TRACE/CONNECT, lê as origens
     * de propriedade e expõe Content-Disposition para o frontend ler o nome dos PDFs.</p>
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuracao = new CorsConfiguration();
        // Padrões de origem: aceitam valores exatos ("http://localhost:5173") e curingas ("http://localhost:*").
        configuracao.setAllowedOriginPatterns(origensPermitidas.stream().map(String::trim).filter(o -> !o.isEmpty()).toList());
        configuracao.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"));
        configuracao.setAllowedHeaders(List.of("*"));
        configuracao.setExposedHeaders(List.of(HttpHeaders.CONTENT_DISPOSITION, HttpHeaders.CONTENT_LENGTH,
                HttpHeaders.ETAG, RequisicaoIdFilter.CABECALHO));
        configuracao.setAllowCredentials(true);
        configuracao.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuracao);
        return source;
    }

    /**
     * Configuração do gerenciador de autenticação.
     */
    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration authConfig) throws Exception {
        return authConfig.getAuthenticationManager();
    }

    /**
     * Configuração do encoder de senhas.
     */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    /**
     * Provedor de autenticação do login (nome e senha).
     *
     * <p>Por padrão o Spring Security verifica se a conta está INATIVA/BLOQUEADA <b>antes</b> de conferir a senha.
     * Com isso, uma senha errada já revelava "Usuário inativo" e permitia descobrir quais contas existem e
     * em que situação estão (auditoria M-02). Aqui a situação da conta só é verificada <b>depois</b> que a senha
     * confere: com senha errada a resposta é sempre "Nome de usuário ou senha inválidos."</p>
     */
    @Bean
    public DaoAuthenticationProvider authenticationProvider(PasswordEncoder passwordEncoder) {
        // Spring Security 7: o UserDetailsService entra pelo construtor.
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(usuarioDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        // Nada é verificado antes da senha.
        provider.setPreAuthenticationChecks(usuario -> { });
        // Situação da conta verificada somente com a senha correta.
        provider.setPostAuthenticationChecks(usuario -> {
            if (!usuario.isAccountNonLocked()) {
                throw new LockedException("Usuário bloqueado");
            }
            if (!usuario.isEnabled()) {
                throw new DisabledException("Usuário inativo");
            }
            if (!usuario.isAccountNonExpired() || !usuario.isCredentialsNonExpired()) {
                throw new CredentialsExpiredException("Credenciais expiradas");
            }
        });
        return provider;
    }
}
