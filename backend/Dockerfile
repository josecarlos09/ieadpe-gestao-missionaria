# API Sistema de Missões IEADPE Caruaru — Java 21 + Spring Boot 3.3 (Maven Wrapper do projeto).
# Build em dois estágios: o JDK e o Maven ficam só no estágio de build; a imagem final tem apenas o JRE e o .jar.
# Nenhuma credencial entra na imagem: tudo vem de variáveis de ambiente na execução (docker-compose.yml / .env).

# ---------- Estágio 1: build ----------
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

# Dependências primeiro (camada reaproveitada enquanto o pom.xml não muda).
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw \
    && ./mvnw -B -q dependency:go-offline

COPY src src
# Testes rodam fora da imagem (./mvnw test com o banco de teste); aqui só o empacotamento.
RUN ./mvnw -B -q -DskipTests package \
    && cp target/*.jar /app/app.jar

# ---------- Estágio 2: execução ----------
FROM eclipse-temurin:21-jre-alpine

# Usuário sem privilégios (a API não precisa de root).
RUN addgroup -S app && adduser -S -G app -H -s /sbin/nologin app
WORKDIR /app
COPY --from=build --chown=app:app /app/app.jar app.jar
USER app

EXPOSE 8088

# Memória proporcional ao limite do container; encerra em OutOfMemoryError para o Docker reiniciar.
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError" \
    SPRING_PROFILES_ACTIVE=prod

# Saúde do container: /actuator/health/liveness (processo vivo; não depende de banco nem de Redis). A prontidão
# para atender (com o PostgreSQL) é /actuator/health/readiness, para o monitor externo. O wget vem no Alpine.
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=5 \
    CMD wget -q -O /dev/null http://127.0.0.1:8088/missoes/actuator/health/liveness || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]
