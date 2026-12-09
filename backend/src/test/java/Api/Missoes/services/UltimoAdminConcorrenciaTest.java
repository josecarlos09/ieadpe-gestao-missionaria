package Api.Missoes.services;

import Api.Missoes.configs.security.UsuarioDetailsImpl;
import Api.Missoes.dtos.StatusUsuarioRecordDto;
import Api.Missoes.enums.PerfilUsuario;
import Api.Missoes.enums.StatusUsuario;
import Api.Missoes.models.UsuarioModel;
import Api.Missoes.repositorys.UsuarioRepository;
import Api.Missoes.suporte.IntegracaoBase;
import Api.Missoes.suporte.UsuariosTeste;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Dois ADMIN ativos tentam, ao mesmo tempo, inativar um ao outro. Exatamente uma operação pode ter sucesso: o sistema
 * nunca fica sem ADMIN ativo.
 */
class UltimoAdminConcorrenciaTest extends IntegracaoBase {

    @Autowired
    UsuarioService usuarioService;

    @Autowired
    UsuariosTeste usuarios;

    @Autowired
    UsuarioRepository repositorio;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    void doisAdminsInativandoUmAoOutroSimultaneamente() throws Exception {
        UsuarioModel a = usuarios.criar(PerfilUsuario.ADMIN);
        UsuarioModel b = usuarios.criar(PerfilUsuario.ADMIN);
        jdbc.update("UPDATE tb_usuario SET status = 'INATIVO' WHERE perfil = 'ADMIN' AND usuario_id NOT IN (?, ?)",
                a.getUsuarioId(), b.getUsuarioId());

        CountDownLatch largada = new CountDownLatch(1);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        List<Future<Boolean>> resultados = new ArrayList<>();
        resultados.add(executor.submit(inativar(a, b, largada)));
        resultados.add(executor.submit(inativar(b, a, largada)));
        largada.countDown();

        int sucessos = 0;
        for (Future<Boolean> r : resultados) {
            if (r.get()) {
                sucessos++;
            }
        }
        executor.shutdown();

        assertThat(sucessos).isEqualTo(1);
        assertThat(repositorio.countByPerfilAndStatus(PerfilUsuario.ADMIN, StatusUsuario.ATIVO)).isEqualTo(1);
    }

    private Callable<Boolean> inativar(UsuarioModel quem, UsuarioModel alvo, CountDownLatch largada) {
        return () -> {
            SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                    UsuarioDetailsImpl.build(quem), null, UsuarioDetailsImpl.build(quem).getAuthorities()));
            largada.await();
            try {
                usuarioService.alterarStatus(alvo.getUsuarioId(), new StatusUsuarioRecordDto(StatusUsuario.INATIVO));
                return true;
            } catch (RuntimeException e) {
                return false;
            } finally {
                SecurityContextHolder.clearContext();
            }
        };
    }
}
