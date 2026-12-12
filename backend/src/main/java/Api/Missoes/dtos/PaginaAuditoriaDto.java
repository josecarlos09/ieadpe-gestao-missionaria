package Api.Missoes.dtos;

import java.util.List;

/**
 * Página do histórico, no mesmo formato das outras listas ({@code content} e {@code page}). A contagem para em
 * {@code AuditoriaConsultaService.LIMITE_CONTAGEM}: com {@code totalLimitado}, há mais registros do que o total diz.
 */
public record PaginaAuditoriaDto(List<AuditoriaResumoDto> content, Pagina page, boolean totalLimitado) {

    public record Pagina(int size, int number, long totalElements, int totalPages) {
    }
}
