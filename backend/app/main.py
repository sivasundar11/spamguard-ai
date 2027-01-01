"""FastAPI application entrypoint for SpamGuard AI."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.routes import analytics, history, model_info, predict
from app.services.database import db_manager
from ml.predict import classifier_service

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    # Configure classifier paths from settings and load model once at startup
    classifier_service.model_path = settings.resolved_model_path
    classifier_service.tokenizer_path = settings.resolved_tokenizer_path
    classifier_service.metadata_path = settings.resolved_metadata_path

    try:
        classifier_service.load()
    except FileNotFoundError as exc:
        logger.warning("ML artifacts not loaded at startup: %s", exc)

    db_manager.connect()
    yield
    db_manager.disconnect()


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="SpamGuard AI API",
        description="Intelligent AI-based spam email detection backend powered by TensorFlow BiLSTM & MongoDB.",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/api/docs",
        redoc_url="/api/redoc",
        openapi_url="/api/openapi.json",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, exc: RequestValidationError):
        errors = exc.errors()
        first_msg = "Invalid request input."
        if errors:
            raw_msg = str(errors[0].get("msg", first_msg))
            first_msg = raw_msg.replace("Value error, ", "")
        return JSONResponse(
            status_code=422,
            content={"detail": first_msg},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_request: Request, exc: Exception):
        logger.exception("Unhandled exception: %s", exc)
        return JSONResponse(
            status_code=500,
            content={"detail": "An internal server error occurred."},
        )

    app.include_router(predict.router)
    app.include_router(history.router)
    app.include_router(analytics.router)
    app.include_router(model_info.router)

    return app


app = create_app()
