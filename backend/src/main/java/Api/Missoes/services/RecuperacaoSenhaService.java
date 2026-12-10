package Api.Missoes.services;

/** Recuperação de senha por e-mail (token de uso único, 30 minutos). */
public interface RecuperacaoSenhaService {

    boolean disponivel();

    /** Sempre termina sem erro, exista ou não o usuário: a resposta não revela quem está cadastrado. */
    void solicitar(String identificador, String ip);

    /** Troca a senha e encerra as sessões abertas. Link inválido, usado ou expirado: 422. */
    void redefinir(String token, String novaSenha, String ip);
}
