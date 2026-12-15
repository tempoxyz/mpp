package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"

	"github.com/tempoxyz/mpp-go/pkg/server"
	"github.com/tempoxyz/mpp-go/pkg/tempo"
	charge "github.com/tempoxyz/mpp-go/pkg/tempo/server"
)

func main() {
	// [!code hl:start]
	method, err := charge.New(charge.Config{
		Currencies: []string{tempo.OUSDAddress},                  // OUSD
		Recipient:  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // Your address
		RPCURL:     "https://rpc.moderato.tempo.xyz",             // Tempo testnet (Moderato)
		Store:      tempo.NewMemoryStore(),                       // Development only
	})
	if err != nil {
		log.Fatal(err)
	}

	payment, err := server.New(
		method,
		"localhost", // Realm: your public host, the same on every replica
		os.Getenv("MPP_SECRET_KEY"),
	)
	if err != nil {
		log.Fatal(err)
	}
	// [!code hl:end]

	mux := http.NewServeMux()
	// ChargeFunc returns the 402 Challenge until the request carries a valid Credential.
	mux.Handle("GET /resource", payment.ChargeFunc("0.1", func(w http.ResponseWriter, r *http.Request) { // [!code hl]
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"data": "..."})
	}))

	log.Println("Listening on http://localhost:3000")
	log.Fatal(http.ListenAndServe("localhost:3000", mux))
}
