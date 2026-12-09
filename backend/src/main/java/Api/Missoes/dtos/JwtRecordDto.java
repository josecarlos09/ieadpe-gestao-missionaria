package Api.Missoes.dtos;

public record JwtRecordDto(String token, String tipo, long expiraEmSegundos, UsuarioResponseDto usuario) {

    public JwtRecordDto(String token, long expiraEmSegundos, UsuarioResponseDto usuario) {
        this(token, "Bearer", expiraEmSegundos, usuario);
    }
}
