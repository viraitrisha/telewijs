# TeleWijs AI API

Base URL: `http://127.0.0.1:8000`

## Endpoints

### `GET /health`
Controleert of de API draait en `data/pakketten.csv` aanwezig is.

Response (`200 OK`):
```json
{ "status": "ok", "pakketten_csv": true }