package Api.Missoes.services;

import Api.Missoes.configs.observabilidade.RequisicaoIdFilter;
import Api.Missoes.configs.security.UsuarioDetailsImpl;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.ResultadoAuditoria;
import Api.Missoes.models.AuditoriaModel;
import Api.Missoes.repositorys.AuditoriaRepository;
import Api.Missoes.utils.Relogio;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.MDC;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Grava a trilha de auditoria. O usuário responsável, o IP e o ID da requisição vêm do contexto, nunca do cliente.
 *
 * <p>{@link #registrar} participa da transação da operação: se a operação for desfeita, o registro também é.
 * {@link #registrarIsolado} grava em transação própria, para tentativas que falham (login recusado) ficarem
 * registradas mesmo com a operação desfeita.</p>
 */
@Service
public class AuditoriaService {

    private final AuditoriaRepository repositorio;
    private final ObjectMapper objectMapper;

    public AuditoriaService(AuditoriaRepository repositorio, ObjectMapper objectMapper) {
        this.repositorio = repositorio;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public void registrar(OperacaoAuditoria operacao, String entidade, Object registroId, Object antes, Object depois) {
        gravar(operacao, entidade, registroId, antes, depois, ResultadoAuditoria.SUCESSO, null, null);
    }

    /** Operação feita em nome de um usuário que ainda não está no contexto de segurança (login). */
    @Transactional
    public void registrarComo(UUID usuarioId, String login, OperacaoAuditoria operacao, String entidade,
                              Object registroId, Object depois) {
        gravar(operacao, entidade, registroId, null, depois, ResultadoAuditoria.SUCESSO, usuarioId, login);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrarIsolado(OperacaoAuditoria operacao, String entidade, Object registroId, Object depois,
                                 ResultadoAuditoria resultado, String loginInformado) {
        gravar(operacao, entidade, registroId, null, depois, resultado, null, loginInformado);
    }

    @Transactional(readOnly = true)
    public Page<AuditoriaModel> listar(Specification<AuditoriaModel> filtro, Pageable pageable) {
        return repositorio.findAll(filtro, pageable);
    }

    private void gravar(OperacaoAuditoria operacao, String entidade, Object registroId, Object antes, Object depois,
                        ResultadoAuditoria resultado, UUID usuarioInformado, String loginInformado) {
        UUID usuarioId = usuarioInformado;
        String login = loginInformado;
        Authentication autenticacao = SecurityContextHolder.getContext().getAuthentication();
        if (usuarioId == null && autenticacao != null
                && autenticacao.getPrincipal() instanceof UsuarioDetailsImpl usuario) {
            usuarioId = usuario.getUsuarioId();
            login = usuario.getLogin();
        }
        repositorio.save(new AuditoriaModel(usuarioId, limitar(login, 60),
                OffsetDateTime.now(Relogio.atual()), operacao, entidade,
                registroId == null ? null : limitar(registroId.toString(), 64),
                json(antes), json(depois), resultado, ipOrigem(),
                limitar(MDC.get(RequisicaoIdFilter.MDC_REQUISICAO), 64)));
    }

    private String json(Object estado) {
        if (estado == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(estado);
        } catch (JacksonException e) {
            throw new IllegalStateException("Estado de auditoria não serializável.", e);
        }
    }

    private static String ipOrigem() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes atributos) {
            HttpServletRequest request = atributos.getRequest();
            return limitar(request.getRemoteAddr(), 64);
        }
        return null;
    }

    /** Remove quebras de linha (injeção em logs e relatórios) e limita o tamanho. */
    static String limitar(String texto, int maximo) {
        if (texto == null) {
            return null;
        }
        String limpo = texto.replaceAll("[\\r\\n\\t]", "_");
        return limpo.length() > maximo ? limpo.substring(0, maximo) : limpo;
    }
}
