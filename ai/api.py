from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from chat import ChatSessie, chat

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

SESSIES: dict[str, ChatSessie] = {}


class ChatRequest(BaseModel):
    bericht: str
    sessie_id: str | None = None


class ChatResponse(BaseModel):
    antwoord: str
    sessie_id: str


@asynccontextmanager
async def lifespan(app: FastAPI):
    pakketten_pad = DATA_DIR / "pakketten.csv"
    if not pakketten_pad.exists():
        raise RuntimeError(f"Ontbrekend databestand: {pakketten_pad}")
    app.state.data_dir = DATA_DIR
    yield


app = FastAPI(title="TeleWijs AI API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "pakketten_csv": (DATA_DIR / "pakketten.csv").exists()}


@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(payload: ChatRequest):
    bericht = payload.bericht.strip()
    if not bericht:
        raise HTTPException(status_code=400, detail="Veld 'bericht' mag niet leeg zijn.")

    sessie_id = payload.sessie_id or str(uuid4())
    sessie = SESSIES.setdefault(sessie_id, ChatSessie())

    antwoord = chat(bericht, sessie=sessie)
    return ChatResponse(antwoord=antwoord, sessie_id=sessie_id)
