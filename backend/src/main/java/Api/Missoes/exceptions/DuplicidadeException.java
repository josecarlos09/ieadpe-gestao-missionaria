package Api.Missoes.exceptions;

/**
 * Cadastro recusado porque o dado já pertence a outro registro (ex.: login já usado por outro usuário) → HTTP 409.
 *
 * <p>A resposta diz qual dado já existe em {@code detalhesErro}, com o nome do campo, para a tela marcar o campo
 * certo e a pessoa revisar antes de tentar de novo.</p>
 */
public class DuplicidadeException extends RuntimeException {

    private final String campo;

    public DuplicidadeException(String campo, String mensagem) {
        super(mensagem);
        this.campo = campo;
    }

    public String getCampo() {
        return campo;
    }
}
