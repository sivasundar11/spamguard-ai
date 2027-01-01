"""Real-time inference module for SpamGuard AI.

Loads the trained TensorFlow/Keras Bidirectional LSTM model and JSON tokenizer
once and executes real-time predictions plus model-driven token attribution
explanations (via batched token occlusion).
"""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Sequence, Tuple

import numpy as np

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import tensorflow as tf
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing.sequence import pad_sequences
from tensorflow.keras.preprocessing.text import tokenizer_from_json

from ml.preprocessing import batch_clean_emails, clean_email_text, extract_surface_observations

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_MODEL_PATH = BASE_DIR / "ml" / "saved_model" / "spamguard_lstm.keras"
DEFAULT_TOKENIZER_PATH = BASE_DIR / "ml" / "tokenizer" / "tokenizer.json"
DEFAULT_METADATA_PATH = BASE_DIR / "ml" / "saved_model" / "model_metadata.json"


@dataclass
class PredictionSignal:
    token: str
    impact: float
    direction: str


class SpamClassifierService:
    """Thread-safe singleton wrapper around the saved Keras model & tokenizer."""

    def __init__(
        self,
        model_path: Path | str = DEFAULT_MODEL_PATH,
        tokenizer_path: Path | str = DEFAULT_TOKENIZER_PATH,
        metadata_path: Path | str = DEFAULT_METADATA_PATH,
    ) -> None:
        self.model_path = Path(model_path)
        self.tokenizer_path = Path(tokenizer_path)
        self.metadata_path = Path(metadata_path)
        self.model: tf.keras.Model | None = None
        self.tokenizer = None
        self.max_len: int = 150
        self.threshold: float = 0.5
        self.metadata: Dict[str, Any] = {}
        self.index_word: Dict[int, str] = {}

    def load(self) -> None:
        """Load serialized model, tokenizer, and metadata from disk."""
        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Trained model not found at {self.model_path}. Run 'python -m ml.train' first."
            )
        if not self.tokenizer_path.exists():
            raise FileNotFoundError(
                f"Tokenizer not found at {self.tokenizer_path}. Run 'python -m ml.train' first."
            )

        logger.info("Loading Keras model from %s", self.model_path)
        self.model = load_model(self.model_path, compile=False)

        logger.info("Loading tokenizer from %s", self.tokenizer_path)
        tokenizer_json = self.tokenizer_path.read_text(encoding="utf-8")
        self.tokenizer = tokenizer_from_json(tokenizer_json)
        self.index_word = {
            idx: word for word, idx in self.tokenizer.word_index.items()
        }

        if self.metadata_path.exists():
            self.metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            hp = self.metadata.get("hyperparameters", {})
            self.max_len = int(hp.get("max_sequence_length", 150))
            self.threshold = float(hp.get("classification_threshold", 0.5))

        # Warm up TensorFlow graph once on startup
        dummy = np.zeros((1, self.max_len), dtype=np.int32)
        _ = self._forward_probs(dummy)
        logger.info("SpamGuard BiLSTM model loaded and warmed up (max_len=%d)", self.max_len)

    def _forward_probs(self, sequences: np.ndarray, chunk_size: int = 128) -> np.ndarray:
        """Run fast direct TensorFlow forward pass without Keras predict() dataset overhead."""
        assert self.model is not None
        if len(sequences) == 0:
            return np.array([], dtype=np.float32)
        outputs: List[np.ndarray] = []
        for start in range(0, len(sequences), chunk_size):
            batch_np = np.asarray(sequences[start : start + chunk_size], dtype=np.int32)
            preds = self.model(batch_np, training=False).numpy().reshape(-1)
            outputs.append(preds)
        return np.concatenate(outputs, axis=0)

    def is_loaded(self) -> bool:
        return self.model is not None and self.tokenizer is not None

    def _ensure_loaded(self) -> None:
        if not self.is_loaded():
            self.load()

    def _vectorize(self, cleaned_texts: Sequence[str]) -> np.ndarray:
        assert self.tokenizer is not None
        sequences = self.tokenizer.texts_to_sequences(cleaned_texts)
        return pad_sequences(
            sequences,
            maxlen=self.max_len,
            padding="post",
            truncating="post",
        )

    def _compute_token_attributions(
        self,
        seq_row: np.ndarray,
        base_spam_prob: float,
        max_tokens_to_test: int = 24,
    ) -> Tuple[List[PredictionSignal], List[PredictionSignal]]:
        """Measure actual BiLSTM probability shift when masking individual tokens."""
        assert self.model is not None
        oov_idx = self.tokenizer.word_index.get("<OOV>", 1) if self.tokenizer else 1

        # Gather unique non-padding, non-OOV token IDs in order of appearance
        unique_ids: List[int] = []
        seen = set()
        for tok_id in seq_row:
            tid = int(tok_id)
            if tid == 0 or tid == oov_idx or tid in seen:
                continue
            if tid in self.index_word:
                seen.add(tid)
                unique_ids.append(tid)
            if len(unique_ids) >= max_tokens_to_test:
                break

        if not unique_ids:
            return [], []

        batch = np.repeat(seq_row[np.newaxis, :], len(unique_ids), axis=0)
        for row_idx, tid in enumerate(unique_ids):
            batch[row_idx, batch[row_idx] == tid] = 0

        occluded_probs = self._forward_probs(batch, chunk_size=32)

        spam_signals: List[PredictionSignal] = []
        ham_signals: List[PredictionSignal] = []

        for tid, occ_prob in zip(unique_ids, occluded_probs):
            # Positive delta means removing the word decreased spam probability
            # => word contributed TOWARD SPAM.
            delta = float(base_spam_prob - float(occ_prob))
            word = self.index_word.get(tid, "")
            if not word:
                continue
            if delta > 0.005:
                spam_signals.append(
                    PredictionSignal(token=word, impact=round(delta * 100, 2), direction="spam")
                )
            elif delta < -0.005:
                ham_signals.append(
                    PredictionSignal(token=word, impact=round(abs(delta) * 100, 2), direction="ham")
                )

        spam_signals.sort(key=lambda s: s.impact, reverse=True)
        ham_signals.sort(key=lambda s: s.impact, reverse=True)
        return spam_signals[:5], ham_signals[:5]

    @staticmethod
    def _build_explanation(
        label: str,
        confidence_pct: float,
        spam_probability: float,
        spam_signals: List[PredictionSignal],
        ham_signals: List[PredictionSignal],
        observations: List[str],
        recognized_tokens: int,
    ) -> str:
        """Build a concise, factual explanation grounded in the model's output."""
        if recognized_tokens == 0:
            return (
                f"Classified as {label} with {confidence_pct:.1f}% confidence "
                "(no known vocabulary tokens matched after preprocessing; classification "
                "reflects baseline model output on out-of-vocabulary input)."
            )

        parts: List[str] = [
            f"The Bidirectional LSTM assigned a {spam_probability * 100:.1f}% spam probability "
            f"({label} at {confidence_pct:.1f}% confidence)."
        ]

        if label == "SPAM" and spam_signals:
            words = ", ".join(f"'{s.token}' (+{s.impact:.1f}%)" for s in spam_signals[:3])
            parts.append(f"Strongest spam-pushing tokens in this email: {words}.")
        elif label == "HAM" and ham_signals:
            words = ", ".join(f"'{s.token}' (-{s.impact:.1f}% spam risk)" for s in ham_signals[:3])
            parts.append(f"Strongest legitimate-context tokens: {words}.")
        elif spam_signals:
            words = ", ".join(f"'{s.token}'" for s in spam_signals[:3])
            parts.append(f"Elevated spam-associated tokens detected ({words}), though overall sequence context remained below the 50% threshold.")

        if observations:
            parts.append("Surface signals: " + "; ".join(observations) + ".")

        return " ".join(parts)

    def predict_single(self, subject: str, content: str) -> Dict[str, Any]:
        """Run full real-time prediction + explanation for a single email."""
        self._ensure_loaded()
        assert self.model is not None

        cleaned = clean_email_text(subject, content)
        padded = self._vectorize([cleaned])
        spam_prob = float(self._forward_probs(padded)[0])

        is_spam = spam_prob >= self.threshold
        prediction = "SPAM" if is_spam else "HAM"
        confidence = (spam_prob if is_spam else (1.0 - spam_prob)) * 100.0

        oov_idx = self.tokenizer.word_index.get("<OOV>", 1) if self.tokenizer else 1
        recognized_tokens = int(np.sum((padded[0] != 0) & (padded[0] != oov_idx)))

        spam_signals, ham_signals = self._compute_token_attributions(padded[0], spam_prob)
        observations = extract_surface_observations(subject, content)
        explanation = self._build_explanation(
            label=prediction,
            confidence_pct=confidence,
            spam_probability=spam_prob,
            spam_signals=spam_signals,
            ham_signals=ham_signals,
            observations=observations,
            recognized_tokens=recognized_tokens,
        )

        return {
            "subject": subject.strip() or "(No Subject)",
            "prediction": prediction,
            "confidence": round(confidence, 2),
            "spam_probability": round(spam_prob * 100.0, 2),
            "ham_probability": round((1.0 - spam_prob) * 100.0, 2),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "explanation": explanation,
            "signals": {
                "spam_tokens": [
                    {"token": s.token, "impact": s.impact} for s in spam_signals
                ],
                "ham_tokens": [
                    {"token": s.token, "impact": s.impact} for s in ham_signals
                ],
                "surface_observations": observations,
                "recognized_tokens": recognized_tokens,
            },
        }

    def predict_batch(
        self,
        items: Sequence[Tuple[str, str]],
    ) -> List[Dict[str, Any]]:
        """Run fast vectorized predictions for bulk CSV classification."""
        self._ensure_loaded()
        assert self.model is not None

        if not items:
            return []

        subjects = [s for s, _ in items]
        bodies = [b for _, b in items]
        cleaned = batch_clean_emails(subjects, bodies)
        padded = self._vectorize(cleaned)
        probs = self._forward_probs(padded, chunk_size=128)

        now_iso = datetime.now(timezone.utc).isoformat()
        results: List[Dict[str, Any]] = []
        for idx, ((subj, body), prob) in enumerate(zip(items, probs), start=1):
            p = float(prob)
            is_spam = p >= self.threshold
            pred = "SPAM" if is_spam else "HAM"
            conf = (p if is_spam else (1.0 - p)) * 100.0
            results.append(
                {
                    "row_number": idx,
                    "subject": (subj or "").strip() or "(No Subject)",
                    "content_preview": (body or "").strip()[:140],
                    "prediction": pred,
                    "confidence": round(conf, 2),
                    "spam_probability": round(p * 100.0, 2),
                    "timestamp": now_iso,
                }
            )
        return results

    def get_model_info(self) -> Dict[str, Any]:
        """Return actual evaluated model metadata from training."""
        if self.metadata:
            return self.metadata
        if self.metadata_path.exists():
            self.metadata = json.loads(self.metadata_path.read_text(encoding="utf-8"))
            return self.metadata
        raise FileNotFoundError(
            f"Model evaluation metadata not found at {self.metadata_path}. "
            "Run 'python -m ml.train' first."
        )


classifier_service = SpamClassifierService()
