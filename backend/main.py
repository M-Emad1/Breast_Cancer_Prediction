"""Serve the frontend and existing fitted pipeline without additional preprocessing."""

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field

logger = logging.getLogger(__name__)

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "pipeline.joblib"
FRONTEND_PATH = Path(__file__).resolve().parents[1] / "frontend"
FEATURE_NAMES = [
    "radius_worst",
    "texture_worst",
    "smoothness_worst",
    "concave points_worst",
    "symmetry_worst",
]
CLASS_NAMES = {0: "Benign", 1: "Malignant"}

FeatureValue = Annotated[float, Field(strict=True, ge=0, allow_inf_nan=False)]
Probability = Annotated[float, Field(ge=0, le=1, allow_inf_nan=False)]


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    radius_worst: FeatureValue
    texture_worst: FeatureValue
    smoothness_worst: FeatureValue
    concave_points_worst: FeatureValue
    symmetry_worst: FeatureValue


class Probabilities(BaseModel):
    benign: Probability
    malignant: Probability


class PredictionResponse(BaseModel):
    prediction: Literal["Benign", "Malignant"]
    probabilities: Probabilities


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Each server worker loads its own model once, before serving requests.
    pipeline = joblib.load(MODEL_PATH)
    if pipeline.feature_names_in_.tolist() != FEATURE_NAMES:
        raise RuntimeError("The model's feature names or order are incompatible.")
    if set(pipeline.classes_.tolist()) != set(CLASS_NAMES):
        raise RuntimeError("The model's class labels are incompatible.")
    app.state.pipeline = pipeline
    try:
        yield
    finally:
        del app.state.pipeline


app = FastAPI(
    title="Breast Cancer Prediction API",
    lifespan=lifespan,
    telemetry={"tracing": False, "metrics": False, "logs": False},
)
app.mount("/static", StaticFiles(directory=FRONTEND_PATH), name="static")


@app.get("/", response_class=FileResponse, include_in_schema=False)
def frontend() -> FileResponse:
    return FileResponse(FRONTEND_PATH / "index.html")


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    # Exclude raw inputs: NaN/Infinity cannot be serialized in a JSON response.
    return JSONResponse(
        status_code=422,
        content={
            "detail": [
                {"loc": error["loc"], "msg": error["msg"], "type": error["type"]}
                for error in exc.errors()
            ]
        },
    )


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post(
    "/api/predict",
    response_model=PredictionResponse,
    responses={500: {"description": "Model inference failed"}},
)
def predict(payload: PredictionRequest, request: Request) -> PredictionResponse:
    features = pd.DataFrame(
        [
            [
                payload.radius_worst,
                payload.texture_worst,
                payload.smoothness_worst,
                payload.concave_points_worst,
                payload.symmetry_worst,
            ]
        ],
        columns=FEATURE_NAMES,
    )
    pipeline = request.app.state.pipeline
    try:
        prediction = int(pipeline.predict(features)[0])
        probabilities = {
            CLASS_NAMES[int(class_id)].lower(): float(probability)
            for class_id, probability in zip(
                pipeline.classes_, pipeline.predict_proba(features)[0], strict=True
            )
        }
        return PredictionResponse(
            prediction=CLASS_NAMES[prediction],
            probabilities=Probabilities(**probabilities),
        )
    except Exception as exc:
        logger.exception("Model inference failed")
        raise HTTPException(status_code=500, detail="Prediction failed.") from exc
