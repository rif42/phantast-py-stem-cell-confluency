from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app.routers import auth, pipelines, results

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Phantom Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api")
app.include_router(pipelines.router, prefix="/api")
app.include_router(results.router, prefix="/api")


@app.get("/health")
def health():
    return {"status": "ok"}
