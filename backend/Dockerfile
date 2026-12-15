FROM golang:1.24-alpine AS build

WORKDIR /src
COPY go.mod ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/worker ./cmd/worker

FROM alpine:3.21
RUN addgroup -S aftershock && adduser -S aftershock -G aftershock
COPY --from=build /out/api /app/api
COPY --from=build /out/worker /app/worker
USER aftershock
EXPOSE 8080 8081
ENTRYPOINT ["/app/api"]
