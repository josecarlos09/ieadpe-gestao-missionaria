package Api.Missoes.configs.security;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

/** Contadores em memória, com as mesmas regras do banco (usado nos testes de unidade). */
public class ArmazenamentoTentativasMemoria implements ArmazenamentoTentativas {

    private record Registro(int falhas, Instant inicioJanela, Instant bloqueadoAte, int bloqueios, Instant atualizadoEm) {}

    private final Map<String, Registro> registros = new HashMap<>();

    @Override
    public synchronized Instant bloqueadoAte(Collection<String> chaves, Instant agora) {
        Instant maior = null;
        for (String chave : chaves) {
            Registro r = registros.get(chave);
            if (r != null && r.bloqueadoAte() != null && r.bloqueadoAte().isAfter(agora)
                    && (maior == null || r.bloqueadoAte().isAfter(maior))) {
                maior = r.bloqueadoAte();
            }
        }
        return maior;
    }

    @Override
    public synchronized Instant registrarFalha(String chave, int maximo, Instant agora, Duration janela,
                                               Duration base, Duration teto) {
        Registro r = registros.getOrDefault(chave, new Registro(0, agora, null, 0, agora));
        if (r.bloqueadoAte() != null && r.bloqueadoAte().isAfter(agora)) {
            return null;
        }
        int bloqueios = r.atualizadoEm().isBefore(agora.minus(Duration.ofHours(24))) ? 0 : r.bloqueios();
        int falhas = r.falhas();
        Instant inicio = r.inicioJanela();
        if (r.bloqueadoAte() != null || !inicio.plus(janela).isAfter(agora)) {
            falhas = 0;
            inicio = agora;
        }
        falhas++;
        Instant ate = null;
        if (falhas >= maximo) {
            Duration duracao = base.multipliedBy(1L << Math.min(bloqueios, 20));
            ate = agora.plus(duracao.compareTo(teto) > 0 ? teto : duracao);
            bloqueios++;
        }
        registros.put(chave, new Registro(falhas, inicio, ate, bloqueios, agora));
        return ate;
    }

    @Override
    public synchronized void limpar(String chave) {
        registros.remove(chave);
    }

    @Override
    public synchronized int limparAntigos(Instant agora) {
        int antes = registros.size();
        registros.entrySet().removeIf(e -> e.getValue().atualizadoEm().isBefore(agora.minus(Duration.ofDays(1)))
                && (e.getValue().bloqueadoAte() == null || !e.getValue().bloqueadoAte().isAfter(agora)));
        return antes - registros.size();
    }
}
