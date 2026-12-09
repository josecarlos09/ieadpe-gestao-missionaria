package Api.Missoes.configs.saude;

import java.time.Duration;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Executa a verificação de uma dependência com <b>prazo máximo</b>, para que o health check nunca fique preso
 * esperando um serviço lento (01/12/2026: a checagem padrão do Redis levou 17,5 s e derrubou o
 * {@code /actuator/health} público).
 *
 * <p>Cada dependência tem a sua instância, com uma thread própria (daemon). Se a verificação anterior ainda não
 * terminou (a dependência continua sem responder), a nova consulta não empilha outra espera: responde na hora
 * como "sem resposta", até a anterior voltar.</p>
 */
public class VerificacaoComPrazo implements AutoCloseable {

    /** Resultado de uma verificação. {@code erro} é nulo quando deu certo ou estourou o prazo. */
    public record Resultado(boolean ok, boolean semResposta, long milissegundos, Throwable erro) {
    }

    private final ExecutorService executor;
    private final Duration prazo;
    private final AtomicBoolean emAndamento = new AtomicBoolean(false);

    public VerificacaoComPrazo(String nome, Duration prazo) {
        this.prazo = prazo;
        this.executor = Executors.newSingleThreadExecutor(tarefa -> {
            Thread t = new Thread(tarefa, "saude-" + nome);
            t.setDaemon(true);
            return t;
        });
    }

    public Duration prazo() {
        return prazo;
    }

    public Resultado executar(Callable<?> verificacao) {
        long inicio = System.nanoTime();
        if (!emAndamento.compareAndSet(false, true)) {
            return new Resultado(false, true, 0, null);
        }
        Future<?> futuro;
        try {
            futuro = executor.submit(() -> {
                try {
                    return verificacao.call();
                } finally {
                    emAndamento.set(false);
                }
            });
        } catch (RuntimeException e) {
            emAndamento.set(false);
            return new Resultado(false, false, decorrido(inicio), e);
        }
        try {
            futuro.get(prazo.toMillis(), TimeUnit.MILLISECONDS);
            return new Resultado(true, false, decorrido(inicio), null);
        } catch (TimeoutException e) {
            // A tarefa continua até a dependência responder ou o timeout do próprio cliente vencer;
            // enquanto isso, emAndamento evita empilhar novas esperas.
            return new Resultado(false, true, decorrido(inicio), null);
        } catch (ExecutionException e) {
            return new Resultado(false, false, decorrido(inicio), e.getCause() != null ? e.getCause() : e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return new Resultado(false, true, decorrido(inicio), null);
        }
    }

    private static long decorrido(long inicio) {
        return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - inicio);
    }

    @Override
    public void close() {
        executor.shutdownNow();
    }
}
