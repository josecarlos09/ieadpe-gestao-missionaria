package Api.Missoes.dtos;

import Api.Missoes.models.EnvioEmailModel;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

public record EnvioEmailResponseDto(UUID id, String relatorio, String titulo, String formato, Map<String, Object> filtros,
                                    String destinatario, String assunto, String mensagem, String situacao, String erro,
                                    int tentativas, String enviadoPor, LocalDateTime criadoEm, LocalDateTime enviadoEm,
                                    UUID reenvioDeId) {

    public static EnvioEmailResponseDto de(EnvioEmailModel e) {
        String titulo = Api.Missoes.enums.TipoRelatorio.de(e.getRelatorio()).map(Api.Missoes.enums.TipoRelatorio::titulo)
                .orElse(e.getRelatorio());
        return new EnvioEmailResponseDto(e.getEnvioId(), e.getRelatorio(), titulo, e.getFormato(), e.getFiltros(),
                e.getDestinatario(), e.getAssunto(), e.getMensagem(), e.getSituacao(), e.getErro(), e.getTentativas(),
                e.getUsuario() == null ? null : e.getUsuario().getNome(), e.getCriadoEm(), e.getEnviadoEm(),
                e.getReenvioDeId());
    }
}
