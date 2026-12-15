package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

type serviceStatus struct {
	Name      string    `json:"name"`
	Status    string    `json:"status"`
	CheckedAt time.Time `json:"checkedAt"`
	Detail    string    `json:"detail,omitempty"`
}

type servicesResponse struct {
	Source    string          `json:"source"`
	ObservedAt time.Time      `json:"observedAt"`
	Services  []serviceStatus `json:"services"`
}

type api struct {
	db         *sql.DB
	workerURL  string
	httpClient *http.Client
}

func main() {
	port := env("HTTP_PORT", "8080")
	databaseURL := env("DATABASE_URL", "")
	workerURL := env("WORKER_URL", "http://worker:8081")

	if databaseURL == "" {
		log.Fatal("DATABASE_URL is required")
	}

	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		log.Fatalf("open database configuration: %v", err)
	}
	defer db.Close()

	app := &api{
		db:        db,
		workerURL: strings.TrimRight(workerURL, "/"),
		httpClient: &http.Client{
			Timeout: 1500 * time.Millisecond,
		},
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", app.health)
	mux.HandleFunc("GET /readyz", app.ready)
	mux.HandleFunc("GET /api/v1/services", app.services)

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           withCORS(mux),
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("AFTERSHOCK API listening on :%s", port)
	log.Fatal(server.ListenAndServe())
}

func (a *api) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"service": "aftershock-api",
		"status":  "healthy",
		"checkedAt": time.Now().UTC(),
	})
}

func (a *api) ready(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()

	if err := a.db.PingContext(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{
			"status": "not_ready",
			"reason": "database_unavailable",
		})
		return
	}

	if err := a.probeWorker(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{
			"status": "not_ready",
			"reason": "worker_unavailable",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ready"})
}

func (a *api) services(w http.ResponseWriter, r *http.Request) {
	now := time.Now().UTC()
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()

	dbStatus := serviceStatus{
		Name:      "postgres",
		Status:    "healthy",
		CheckedAt: time.Now().UTC(),
	}
	if err := a.db.PingContext(ctx); err != nil {
		dbStatus.Status = "unhealthy"
		dbStatus.Detail = "Database ping failed"
	}

	workerStatus := serviceStatus{
		Name:      "worker",
		Status:    "healthy",
		CheckedAt: time.Now().UTC(),
	}
	if err := a.probeWorker(ctx); err != nil {
		workerStatus.Status = "unhealthy"
		workerStatus.Detail = "Worker health endpoint did not respond successfully"
	}

	statusCode := http.StatusOK
	if dbStatus.Status != "healthy" || workerStatus.Status != "healthy" {
		statusCode = http.StatusServiceUnavailable
	}

	writeJSON(w, statusCode, servicesResponse{
		Source:     "live-probes",
		ObservedAt: now,
		Services:   []serviceStatus{dbStatus, workerStatus},
	})
}

func (a *api) probeWorker(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, a.workerURL+"/healthz", nil)
	if err != nil {
		return err
	}

	resp, err := a.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return errors.New("worker health check returned non-200")
	}
	return nil
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "http://localhost:5173" || origin == "http://127.0.0.1:5173" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func env(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}
