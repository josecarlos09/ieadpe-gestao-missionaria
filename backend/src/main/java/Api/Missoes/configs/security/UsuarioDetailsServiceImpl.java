package Api.Missoes.configs.security;

import Api.Missoes.repositorys.UsuarioRepository;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class UsuarioDetailsServiceImpl implements UserDetailsService {

    private final UsuarioRepository usuarioRepository;

    public UsuarioDetailsServiceImpl(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    /** Login: busca pelo login sem diferenciar maiúsculas e ignorando espaços nas pontas. */
    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String login) throws UsernameNotFoundException {
        String normalizado = login == null ? "" : login.strip();
        return usuarioRepository.findByLoginIgnoreCase(normalizado)
                .map(UsuarioDetailsImpl::build)
                .orElseThrow(() -> new UsernameNotFoundException("Usuário não encontrado."));
    }

    /** Requisições autenticadas: busca pelo ID do token (o login pode mudar). */
    @Transactional(readOnly = true)
    public UsuarioDetailsImpl loadUserById(UUID usuarioId) throws UsernameNotFoundException {
        return usuarioRepository.findById(usuarioId)
                .map(UsuarioDetailsImpl::build)
                .orElseThrow(() -> new UsernameNotFoundException("Usuário do token não encontrado."));
    }
}
