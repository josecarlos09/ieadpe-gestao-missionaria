package Api.Missoes.services;

import java.util.UUID;

/** Extrato do talão em PDF. */
public interface ExtratoTalaoService {

    record Arquivo(String nome, byte[] conteudo) {
    }

    /** Visão administrativa: todas as entregas. */
    Arquivo extrato(UUID talaoId);

    /** Visão do agente: só os períodos dele; 404 se nunca teve o talão. */
    Arquivo meuExtrato(UUID talaoId);
}
