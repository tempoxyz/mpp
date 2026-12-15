use std::sync::Arc;

use axum::{Json, Router, routing::get};
use mpp::protocol::methods::tempo::OUSD;
use mpp::server::axum::{ChargeChallenger, ChargeConfig, MppCharge, WithReceipt};
use mpp::server::{Mpp, TempoConfig, tempo};
use serde_json::{Value, json};

// The price of one request, in OUSD.
struct Price;

impl ChargeConfig for Price {
    fn amount() -> &'static str {
        "0.1"
    }
}

// MppCharge returns the 402 Challenge until the request carries a valid Credential.
// [!code hl:start]
async fn resource(charge: MppCharge<Price>) -> WithReceipt<Json<Value>> {
    WithReceipt {
        body: Json(json!({ "data": "..." })),
        receipt: charge.receipt,
    }
}
// [!code hl:end]

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Reads MPP_SECRET_KEY from the environment.
    // [!code hl:start]
    let mpp = Mpp::create(
        tempo(TempoConfig {
            recipient: "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // Your address
        })
        .chain_id(42431) // Tempo testnet (Moderato)
        .currencies([OUSD])
        .rpc_url("https://rpc.moderato.tempo.xyz"),
    )?;
    // [!code hl:end]

    let app = Router::new()
        .route("/resource", get(resource))
        .with_state(Arc::new(mpp) as Arc<dyn ChargeChallenger>); // [!code hl]

    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000").await?;
    println!("Listening on http://localhost:3000");
    axum::serve(listener, app).await?;
    Ok(())
}
