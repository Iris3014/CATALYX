package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"
)

type healthResponse struct {
	Service   string    `json:"service"`
	Status    string    `json:"status"`
	CheckedAt time.Time `json:"checkedAt"`
}

func main() {
	port := os.Getenv("WORKER_PORT")
	if port == "" {
		port = "8081"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(healthResponse{
			Service:   "worker",
			Status:    "healthy",
			CheckedAt: time.Now().UTC(),
		})
	})

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
	}

	log.Printf("worker listening on :%s", port)
	log.Fatal(server.ListenAndServe())
}
