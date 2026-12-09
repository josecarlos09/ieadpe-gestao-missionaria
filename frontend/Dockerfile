# Front-end do Sistema de Missões IEADPE Caruaru — React 19 + Vite 8 (pnpm 9.12.0, Node >= 22.22).
# Estágio 1 gera o build de produção; estágio 2 é um nginx sem root que serve os arquivos e
# encaminha /missoes/ para a API pela rede interna do Docker (mesma origem: sem CORS e sem localhost).

# ---------- Estágio 1: build ----------
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# Caminho relativo: o navegador chama o próprio endereço público e o nginx repassa para a API.
ARG VITE_API_URL=/missoes
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm build

# ---------- Estágio 2: nginx sem privilégios (porta 8080) ----------
# 1.30 (estável): a 1.27 parou de receber correções (auditoria de 30/11/2026).
# Imagem oficial do nginx, e não a nginxinc/nginx-unprivileged: esta parou na 1.30.6 (19/10/2026), com 4 CVEs críticas
# corrigidas na 1.30.7. O RUN abaixo faz o mesmo que ela (sem root, pid e temporários em /tmp) e atualiza os pacotes
# do Alpine, que na imagem base ficam para trás (brotli, curl, libxml2, expat...).
FROM nginx:1.30-alpine
RUN apk upgrade --no-cache \
    && sed -i '/^user /d' /etc/nginx/nginx.conf \
    && sed -i 's,\(/var\)\{0\,1\}/run/nginx.pid,/tmp/nginx.pid,' /etc/nginx/nginx.conf \
    && sed -i "/^http {/a \    proxy_temp_path /tmp/proxy_temp;\n    client_body_temp_path /tmp/client_temp;\n    fastcgi_temp_path /tmp/fastcgi_temp;\n    uwsgi_temp_path /tmp/uwsgi_temp;\n    scgi_temp_path /tmp/scgi_temp;\n" /etc/nginx/nginx.conf \
    && chown -R 101:0 /var/cache/nginx /etc/nginx \
    && chmod -R g+w /var/cache/nginx /etc/nginx
# 101 = usuário "nginx" da imagem, sem privilégios (porta 8080, acima de 1024).
USER 101
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/cabecalhos-seguranca.conf /etc/nginx/snippets/cabecalhos-seguranca.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/saude || exit 1
