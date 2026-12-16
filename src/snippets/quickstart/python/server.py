from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from mpp import Credential, Receipt
from mpp.methods.tempo import OUSD
from mpp.methods.tempo import server as tempo
from mpp.server import Mpp, pay

app = FastAPI()

# Reads MPP_SECRET_KEY from the environment.
# [!code hl:start]
payment = Mpp(
    methods=tempo.charge(
        chain_id=42431,  # Tempo testnet (Moderato)
        currencies=[OUSD],
        recipient="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",  # Your address
    ),
)
# [!code hl:end]


# @pay returns the 402 Challenge until the request carries a valid Credential.
@app.get("/resource")
@pay(payment.charge(amount="0.1"))  # [!code hl]
async def resource(request: Request, credential: Credential, receipt: Receipt):
    return JSONResponse({"data": "..."})
