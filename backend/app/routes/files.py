from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from app.csv_files import file_path

router = APIRouter()


@router.get("/files/{run_id}/{name}.csv")
def download_csv(run_id: str, name: str):
    path = file_path(run_id, name)
    if path is None:
        raise HTTPException(status_code=404, detail="File not found. Run the calculation again.")
    return FileResponse(path, media_type="text/csv", filename=f"{name}.csv")
