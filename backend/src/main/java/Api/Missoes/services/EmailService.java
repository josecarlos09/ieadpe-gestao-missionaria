package Api.Missoes.services;

/** Envio de e-mail pelo SMTP configurado, com novas tentativas e disjuntor (Resilience4j). */
public interface EmailService {

    /** Há SMTP configurado (MAIL_HOST)? Sem ele, relatórios por e-mail e recuperação de senha ficam desligados. */
    boolean habilitado();

    /**
     * Envia a mensagem. Lança {@link FalhaEnvioException} com uma explicação legível depois das novas tentativas.
     *
     * @return quantas tentativas foram feitas
     */
    int enviar(Mensagem mensagem);

    record Mensagem(String para, String assunto, String texto, Anexo anexo) {
    }

    record Anexo(String nome, byte[] conteudo, String tipo) {
    }

    class FalhaEnvioException extends RuntimeException {
        private final int tentativas;

        public FalhaEnvioException(String mensagem, int tentativas, Throwable causa) {
            super(mensagem, causa);
            this.tentativas = tentativas;
        }

        public int tentativas() {
            return tentativas;
        }
    }
}
