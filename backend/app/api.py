from fastapi import APIRouter

from app.routes import files, fitting, layers, neutron, xray

router = APIRouter()
router.include_router(layers.router)
router.include_router(xray.router)
router.include_router(neutron.router)
router.include_router(files.router)
router.include_router(fitting.router)


@router.get("/health")
def health():
    return {"status": "ok"}
