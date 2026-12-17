package main

import (
	"context"
	"fmt"
	"io"
	"log"
	"os"

	"github.com/tempoxyz/mpp-go/pkg/client"
	"github.com/tempoxyz/mpp-go/pkg/mpp"
	charge "github.com/tempoxyz/mpp-go/pkg/tempo/client"
)

func main() {
	// [!code hl:start]
	method, err := charge.New(charge.Config{
		PaymentPolicy: charge.MaxAmountAnyCurrency("0.10", 6), // Max per request
		PrivateKey:    os.Getenv("MPP_PRIVATE_KEY"),
		RPCURL:        "https://rpc.moderato.tempo.xyz", // Tempo testnet (Moderato)
	})
	if err != nil {
		log.Fatal(err)
	}
	c := client.New([]client.Method{method})
	// [!code hl:end]

	resp, err := c.Get(context.Background(), "https://mpp.dev/api/ping/paid")
	if err != nil {
		log.Fatal(err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Fatal(err)
	}

	fmt.Println("Status:", resp.StatusCode)
	if receipt, err := mpp.ReceiptFromResponse(resp); err == nil {
		fmt.Println("Reference:", receipt.Reference)
	}
	fmt.Println("Body:", string(body))
}
