from fastapi import APIRouter

from app.routes import files, layers, neutron, xray

router = APIRouter()
router.include_router(layers.router)
router.include_router(xray.router)
router.include_router(neutron.router)
router.include_router(files.router)


@router.get("/health")
def health():
    return {"status": "ok"}
