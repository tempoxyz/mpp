import asyncio
import os

from mpp import Receipt
from mpp.client import Mpp
from mpp.methods.tempo import OUSD, PATH_USD, TempoAccount
from mpp.methods.tempo import client as tempo


async def main() -> None:
    # [!code hl:start]
    method = tempo.charge(
        account=TempoAccount.from_key(os.environ["MPP_PRIVATE_KEY"]),
        allowed_chain_ids=[42431],  # Tempo testnet (Moderato)
        currencies=[OUSD, PATH_USD],  # Stablecoins this client pays with
        max_amount="0.10",  # Pay at most 0.10 per request
        max_amount_decimals=6,
    )

    async with Mpp(allowed_origins=["https://mpp.dev"], methods=[method]) as payment:
        response = await payment.fetch("https://mpp.dev/api/ping/paid")
    # [!code hl:end]

    print("Status:", response.status_code)
    if header := response.headers.get("payment-receipt"):
        receipt = Receipt.from_payment_receipt(header)
        print("Reference:", receipt.reference)
    print("Body:", response.text)


asyncio.run(main())
