package Api.Missoes.configs;

import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.validates.SenhaConstraintImpl;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Cria o primeiro ADMIN na inicialização, a partir de ADMIN_LOGIN, ADMIN_NOME e ADMIN_SENHA, somente se ainda não
 * houver nenhum ADMIN ativo. Senha fora da regra impede a subida: o erro aparece logo na implantação, e não depois,
 * quando ninguém conseguir entrar.
 */
@Component
public class CargaInicialConfig implements ApplicationRunner {

    private static final Logger logger = LogManager.getLogger(CargaInicialConfig.class);

    private final UsuarioRepository repositorio;
    private final PasswordEncoder encoder;
    private final String login;
    private final String nome;
    private final String senha;

    public CargaInicialConfig(UsuarioRepository repositorio, PasswordEncoder encoder,
                              @Value("${aplicacao.admin-inicial.login:}") String login,
                              @Value("${aplicacao.admin-inicial.nome:}") String nome,
                              @Value("${aplicacao.admin-inicial.senha:}") String senha) {
        this.repositorio = repositorio;
        this.encoder = encoder;
        this.login = login == null ? "" : login.strip();
        this.nome = nome == null ? "" : nome.strip();
        this.senha = senha;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (repositorio.countByPerfilAndStatus(PerfilUsuario.ADMIN, StatusUsuario.ATIVO) > 0) {
            if (StringUtils.hasText(senha)) {
                logger.info("Já existe ADMIN ativo; ADMIN_LOGIN/ADMIN_SENHA foram ignorados e podem ser removidos do ambiente.");
            }
            return;
        }
        if (!StringUtils.hasText(login) || !StringUtils.hasText(nome) || !StringUtils.hasText(senha)) {
            logger.warn("Nenhum ADMIN ativo cadastrado. Defina ADMIN_LOGIN, ADMIN_NOME e ADMIN_SENHA para criar o "
                    + "primeiro na próxima inicialização.");
            return;
        }
        if (!SenhaConstraintImpl.valida(senha)) {
            throw new IllegalStateException("ADMIN_SENHA não atende à regra: pelo menos 8 caracteres, com letras e números.");
        }
        if (repositorio.existsByLoginIgnoreCase(login)) {
            throw new IllegalStateException("ADMIN_LOGIN '" + login + "' já pertence a outro usuário. Escolha outro login.");
        }
        UsuarioModel admin = new UsuarioModel();
        admin.setLogin(login);
        admin.setNome(nome);
        admin.setSenha(encoder.encode(senha));
        admin.setPerfil(PerfilUsuario.ADMIN);
        admin.setStatus(StatusUsuario.ATIVO);
        repositorio.save(admin);
        logger.info("ADMIN inicial '{}' criado.", login);
    }
}
