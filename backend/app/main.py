from fastapi import FastAPI

app = FastAPI(title="VYBE")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
