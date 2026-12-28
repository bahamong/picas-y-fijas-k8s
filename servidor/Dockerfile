# Se construye desde la raíz del repositorio:
#   docker build -f servidor/Dockerfile -t bahamong/picas-fijas:2.0 .
FROM node:22-alpine AS web
WORKDIR /repo/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build:servidor

FROM python:3.12-slim
WORKDIR /code
COPY servidor/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY servidor/app/ ./app/
COPY --from=web /repo/servidor/app/static ./app/static
USER 65534
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
