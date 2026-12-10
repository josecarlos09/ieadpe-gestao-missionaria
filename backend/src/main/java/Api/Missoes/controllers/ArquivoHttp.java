package Api.Missoes.controllers;

import Api.Missoes.services.ExtratoTalaoService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;

/** Resposta de download (PDF ou planilha) com nome de arquivo e sem cache. */
final class ArquivoHttp {

    private ArquivoHttp() {
    }

    static ResponseEntity<byte[]> anexo(ExtratoTalaoService.Arquivo arquivo, MediaType tipo) {
        return anexo(arquivo.nome(), arquivo.conteudo(), tipo);
    }

    static ResponseEntity<byte[]> anexo(String nome, byte[] conteudo, MediaType tipo) {
        return ResponseEntity.ok()
                .contentType(tipo)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(nome, StandardCharsets.UTF_8).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(conteudo);
    }
}
