from fastapi import FastAPI

from .api import router

app = FastAPI(title="App API")
app.include_router(router, prefix="/api")
