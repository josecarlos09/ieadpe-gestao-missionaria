package Api.Missoes.services.impl;

import Api.Missoes.dtos.EnviarRelatorioRecordDto;
import Api.Missoes.dtos.EnvioEmailResponseDto;
import Api.Missoes.enums.OperacaoAuditoria;
import Api.Missoes.enums.TipoRelatorio;
import Api.Missoes.exceptions.ConflitoEstadoException;
import Api.Missoes.exceptions.NotFoundException;
import Api.Missoes.exceptions.RegraNegocioException;
import Api.Missoes.models.EnvioEmailModel;
import Api.Missoes.repositorys.EnvioEmailRepository;
import Api.Missoes.services.AuditoriaService;
import Api.Missoes.services.EmailService;
import Api.Missoes.services.EnvioEmailService;
import Api.Missoes.services.ExtratoTalaoService;
import Api.Missoes.services.RelatorioService;
import Api.Missoes.services.UsuarioService;
import Api.Missoes.utils.Relogio;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import Api.Missoes.documents.CabecalhoInstitucional;
import org.springframework.util.StringUtils;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class EnvioEmailServiceImpl implements EnvioEmailService {

    private static final DateTimeFormatter DATA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final EnvioEmailRepository repositorio;
    private final EmailService email;
    private final RelatorioService relatorios;
    private final UsuarioService usuarios;
    private final AuditoriaService auditoria;

    /**
     * O envio não roda numa transação: o SMTP pode levar dezenas de segundos (tentativas e tempos-limite), e
     * nesse tempo uma conexão do banco ficaria presa ou a sessão cairia pelo idle_in_transaction_session_timeout.
     * Monta o anexo numa transação curta, envia sem transação e grava o histórico numa nova.
     */
    private final TransactionTemplate transacao;
    private final TransactionTemplate leitura;

    public EnvioEmailServiceImpl(EnvioEmailRepository repositorio, EmailService email, RelatorioService relatorios,
                                 UsuarioService usuarios, AuditoriaService auditoria,
                                 PlatformTransactionManager transacoes) {
        this.transacao = new TransactionTemplate(transacoes);
        this.leitura = new TransactionTemplate(transacoes);
        this.leitura.setReadOnly(true);
        this.repositorio = repositorio;
        this.email = email;
        this.relatorios = relatorios;
        this.usuarios = usuarios;
        this.auditoria = auditoria;
    }

    @Override
    public EnvioEmailResponseDto enviar(EnviarRelatorioRecordDto dto) {
        TipoRelatorio tipo = TipoRelatorio.de(dto.tipo())
                .orElseThrow(() -> new RegraNegocioException("Relatório desconhecido."));
        Map<String, Object> filtros = new LinkedHashMap<>();
        filtros.put("desde", dto.desde().toString());
        filtros.put("ate", dto.ate().toString());
        if (dto.areaId() != null) filtros.put("areaId", dto.areaId().toString());
        if (dto.congregacaoId() != null) filtros.put("congregacaoId", dto.congregacaoId().toString());
        if (dto.agenteId() != null) filtros.put("agenteId", dto.agenteId().toString());
        String assunto = StringUtils.hasText(dto.assunto()) ? dto.assunto().strip()
                : tipo.titulo() + " — " + DATA.format(dto.desde()) + " a " + DATA.format(dto.ate());
        String mensagem = StringUtils.hasText(dto.mensagem()) ? dto.mensagem().strip() : null;
        return executar(tipo, dto.formato(), filtros, dto.destinatario().strip(), assunto, mensagem, null);
    }

    @Override
    public EnvioEmailResponseDto reenviar(UUID envioId) {
        EnvioEmailModel original = leitura.execute(st -> repositorio.findById(envioId))
                .orElseThrow(() -> new NotFoundException("Envio não encontrado."));
        TipoRelatorio tipo = TipoRelatorio.de(original.getRelatorio())
                .orElseThrow(() -> new RegraNegocioException("Relatório desconhecido."));
        return executar(tipo, original.getFormato(), original.getFiltros(), original.getDestinatario(),
                original.getAssunto(), original.getMensagem(), original.getEnvioId());
    }

    @Override
    @Transactional(readOnly = true)
    public Page<EnvioEmailResponseDto> listar(String situacao, Pageable pageable) {
        Page<EnvioEmailModel> pagina = StringUtils.hasText(situacao)
                ? repositorio.findBySituacaoOrderByCriadoEmDesc(situacao, pageable)
                : repositorio.findAllByOrderByCriadoEmDesc(pageable);
        return pagina.map(EnvioEmailResponseDto::de);
    }

    private EnvioEmailResponseDto executar(TipoRelatorio tipo, String formato, Map<String, Object> filtros,
                                           String para, String assunto, String mensagem, UUID reenvioDe) {
        if (!email.habilitado()) {
            throw new ConflitoEstadoException("O envio de e-mail não está configurado. Peça ao responsável técnico "
                    + "para informar o servidor SMTP (MAIL_HOST).");
        }
        RelatorioService.Filtros f = new RelatorioService.Filtros(LocalDate.parse((String) filtros.get("desde")),
                LocalDate.parse((String) filtros.get("ate")), uuid(filtros.get("areaId")),
                uuid(filtros.get("congregacaoId")), uuid(filtros.get("agenteId")));
        ExtratoTalaoService.Arquivo arquivo = leitura.execute(st -> relatorios.arquivo(tipo, f, formato));

        EnvioEmailModel e = new EnvioEmailModel();
        e.setRelatorio(tipo.identificador());
        e.setFormato(formato);
        e.setFiltros(filtros);
        e.setDestinatario(para);
        e.setAssunto(assunto);
        e.setMensagem(mensagem);
        e.setUsuario(leitura.execute(st -> usuarios.buscarAutenticado()));
        e.setCriadoEm(Relogio.agora());
        e.setReenvioDeId(reenvioDe);

        StringBuilder texto = new StringBuilder();
        if (mensagem != null) texto.append(mensagem).append("\n\n");
        texto.append("Segue em anexo: ").append(tipo.titulo()).append(", de ").append(DATA.format(f.desde()))
                .append(" a ").append(DATA.format(f.ate())).append(".\n\n")
                .append("Secretaria de Missões · IEADPE Filial Caruaru\n")
                .append(CabecalhoInstitucional.LEMA).append('\n');
        String tipoMime = "xlsx".equals(formato)
                ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/pdf";
        try {
            int tentativas = email.enviar(new EmailService.Mensagem(para, assunto, texto.toString(),
                    new EmailService.Anexo(arquivo.nome(), arquivo.conteudo(), tipoMime)));
            e.setSituacao("ENVIADO");
            e.setTentativas(tentativas);
            e.setEnviadoEm(Relogio.agora());
        } catch (EmailService.FalhaEnvioException falha) {
            e.setSituacao("FALHOU");
            e.setTentativas(falha.tentativas());
            e.setErro(falha.getMessage());
        }
        return transacao.execute(st -> {
            repositorio.saveAndFlush(e);
            Map<String, Object> detalhe = new LinkedHashMap<>();
            detalhe.put("relatorio", tipo.identificador());
            detalhe.put("formato", formato);
            detalhe.put("destinatario", para);
            detalhe.put("situacao", e.getSituacao());
            auditoria.registrar("ENVIADO".equals(e.getSituacao()) ? OperacaoAuditoria.EMAIL_ENVIADO
                    : OperacaoAuditoria.EMAIL_FALHOU, "EMAIL", e.getEnvioId(), null, detalhe);
            return EnvioEmailResponseDto.de(e);
        });
    }

    private static UUID uuid(Object v) {
        return v == null ? null : UUID.fromString(v.toString());
    }
}
