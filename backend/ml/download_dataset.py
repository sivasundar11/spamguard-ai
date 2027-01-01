"""Dataset acquisition helper for SpamGuard AI.

Downloads the public Enron-Spam email dataset (33,716 labeled emails) and
optionally the Apache SpamAssassin public corpus, or verifies a manually placed
CSV file in ``backend/datasets/``.
"""

from __future__ import annotations

import logging
import zipfile
from pathlib import Path
import requests

logger = logging.getLogger(__name__)

DATASETS_DIR = Path(__file__).resolve().parent.parent / "datasets"
ENRON_ZIP_URL = (
    "https://raw.githubusercontent.com/MWiechmann/enron_spam_data/master/enron_spam_data.zip"
)
ENRON_ZIP_PATH = DATASETS_DIR / "enron_spam_data.zip"
ENRON_CSV_PATH = DATASETS_DIR / "enron_spam_data.csv"


def ensure_enron_dataset(force_download: bool = False) -> Path:
    """Ensure ``enron_spam_data.csv`` exists locally, downloading if needed.

    Raises:
        RuntimeError: If the dataset is missing and cannot be downloaded,
            including clear manual setup instructions.
    """
    DATASETS_DIR.mkdir(parents=True, exist_ok=True)

    if ENRON_CSV_PATH.exists() and ENRON_CSV_PATH.stat().st_size > 0 and not force_download:
        logger.info("Found existing dataset at %s", ENRON_CSV_PATH)
        return ENRON_CSV_PATH

    if ENRON_ZIP_PATH.exists() and ENRON_ZIP_PATH.stat().st_size > 0 and not force_download:
        logger.info("Extracting existing archive %s", ENRON_ZIP_PATH)
        with zipfile.ZipFile(ENRON_ZIP_PATH, "r") as zf:
            zf.extractall(DATASETS_DIR)
        if ENRON_CSV_PATH.exists():
            return ENRON_CSV_PATH

    logger.info("Downloading Enron-Spam dataset from %s ...", ENRON_ZIP_URL)
    try:
        response = requests.get(ENRON_ZIP_URL, timeout=60, stream=True)
        response.raise_for_status()
        with open(ENRON_ZIP_PATH, "wb") as f:
            for chunk in response.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)

        with zipfile.ZipFile(ENRON_ZIP_PATH, "r") as zf:
            zf.extractall(DATASETS_DIR)

        if not ENRON_CSV_PATH.exists():
            raise FileNotFoundError(
                f"Archive extracted, but {ENRON_CSV_PATH.name} was not found."
            )

        logger.info("Dataset successfully downloaded to %s", ENRON_CSV_PATH)
        return ENRON_CSV_PATH
    except Exception as exc:
        raise RuntimeError(
            "Unable to download the Enron-Spam public dataset automatically.\n"
            "Manual setup instructions:\n"
            "1. Download 'enron_spam_data.zip' from "
            "https://github.com/MWiechmann/enron_spam_data\n"
            f"2. Extract 'enron_spam_data.csv' into: {DATASETS_DIR}\n"
            "3. Re-run: python -m ml.train\n"
            f"Original error: {exc}"
        ) from exc


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
    path = ensure_enron_dataset()
    print(f"Dataset ready: {path}")
