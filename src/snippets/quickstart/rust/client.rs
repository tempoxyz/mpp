use mpp::PrivateKeySigner;
use mpp::client::{Fetch, ReceiptExt, TempoProvider};
use mpp::protocol::methods::tempo::{OUSD, PATH_USD};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let signer: PrivateKeySigner = std::env::var("MPP_PRIVATE_KEY")?.parse()?;
    // [!code hl:start]
    let provider = TempoProvider::new(signer, "https://rpc.moderato.tempo.xyz")? // Tempo testnet (Moderato)
        .with_currencies([OUSD, PATH_USD]) // Stablecoins this client pays with
        .with_max_amount("0.10", 6)?; // Pay at most 0.10 per request (6 = token decimals)

    let response = reqwest::Client::new()
        .get("https://mpp.dev/api/ping/paid")
        .header("Accept-Payment", "tempo/charge")
        .send_with_payment(&provider)
        .await?;
    // [!code hl:end]

    println!("Status: {}", response.status());
    if let Some(receipt) = response.payment_receipt() {
        let receipt = receipt?;
        println!("Reference: {}", receipt.reference);
    }
    println!("Body: {}", response.text().await?);
    Ok(())
}
