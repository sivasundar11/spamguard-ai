"""Training and evaluation pipeline for SpamGuard AI.

Trains a Bidirectional LSTM deep learning classifier on the public Enron-Spam
email corpus with strict leakage prevention (deduplication before splitting,
tokenizer fitted strictly on training split, stratified train/val/test split).
"""

from __future__ import annotations

import json
import logging
import os
import random
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
import tensorflow as tf
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau
from tensorflow.keras.layers import (
    Bidirectional,
    Dense,
    Dropout,
    Embedding,
    Input,
    LSTM,
    SpatialDropout1D,
)
from tensorflow.keras.models import Sequential
from tensorflow.keras.preprocessing.sequence import pad_sequences
from tensorflow.keras.preprocessing.text import Tokenizer

from ml.download_dataset import ensure_enron_dataset
from ml.preprocessing import batch_clean_emails

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
SAVED_MODEL_DIR = Path(__file__).resolve().parent / "saved_model"
TOKENIZER_DIR = Path(__file__).resolve().parent / "tokenizer"

MODEL_PATH = SAVED_MODEL_DIR / "spamguard_lstm.keras"
TOKENIZER_PATH = TOKENIZER_DIR / "tokenizer.json"
METADATA_PATH = SAVED_MODEL_DIR / "model_metadata.json"

RANDOM_SEED = 42
MAX_VOCAB_SIZE = 20000
MAX_SEQUENCE_LENGTH = 150
EMBEDDING_DIM = 64
LSTM_UNITS = 64
BATCH_SIZE = 64
MAX_EPOCHS = 15


def set_reproducibility(seed: int = RANDOM_SEED) -> None:
    random.seed(seed)
    np.random.seed(seed)
    tf.random.set_seed(seed)


def load_and_prepare_dataset(dataset_path: Path) -> tuple[pd.DataFrame, Dict[str, Any]]:
    """Load Enron-Spam CSV, clean text, deduplicate, and compute dataset stats."""
    df = pd.read_csv(dataset_path, encoding="utf-8", on_bad_lines="skip")
    raw_count = int(len(df))

    required_cols = {"Subject", "Message", "Spam/Ham"}
    missing = required_cols - set(df.columns)
    if missing:
        raise ValueError(f"Dataset missing required columns: {sorted(missing)}")

    df["Subject"] = df["Subject"].fillna("").astype(str)
    df["Message"] = df["Message"].fillna("").astype(str)
    df["label_str"] = df["Spam/Ham"].astype(str).str.strip().str.lower()
    df = df[df["label_str"].isin(["ham", "spam"])].copy()
    df["label"] = (df["label_str"] == "spam").astype(int)

    logger.info("Preprocessing %d raw email records...", len(df))
    df["cleaned_text"] = batch_clean_emails(df["Subject"], df["Message"])

    # Drop empty cleaned texts and deduplicate BEFORE splitting to avoid leakage
    df = df[df["cleaned_text"].str.len() > 0].copy()
    before_dedup = int(len(df))
    df = df.drop_duplicates(subset=["cleaned_text"]).reset_index(drop=True)
    after_dedup = int(len(df))

    stats = {
        "name": "Enron-Spam Public Email Corpus",
        "source": "https://github.com/MWiechmann/enron_spam_data",
        "raw_records": raw_count,
        "non_empty_records": before_dedup,
        "duplicates_removed": before_dedup - after_dedup,
        "unique_records": after_dedup,
        "ham_count": int((df["label"] == 0).sum()),
        "spam_count": int((df["label"] == 1).sum()),
    }
    return df, stats


def build_bilstm_model(vocab_size: int) -> tf.keras.Model:
    """Build and compile the Bidirectional LSTM email classifier."""
    model = Sequential(
        [
            Input(shape=(MAX_SEQUENCE_LENGTH,), name="token_sequence_input"),
            Embedding(
                input_dim=vocab_size,
                output_dim=EMBEDDING_DIM,
                name="word_embedding",
            ),
            SpatialDropout1D(0.2, name="spatial_dropout"),
            Bidirectional(
                LSTM(LSTM_UNITS, dropout=0.2),
                name="bidirectional_lstm",
            ),
            Dense(64, activation="relu", name="dense_hidden"),
            Dropout(0.3, name="dense_dropout"),
            Dense(1, activation="sigmoid", name="spam_probability"),
        ],
        name="SpamGuard_BiLSTM",
    )
    model.compile(
        loss="binary_crossentropy",
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-3),
        metrics=["accuracy"],
    )
    return model


def extract_architecture_info(model: tf.keras.Model) -> Dict[str, Any]:
    """Extract genuine layer shapes and parameter counts from trained model."""
    layers_info: List[Dict[str, Any]] = []
    for layer in model.layers:
        try:
            output_shape = str(layer.output.shape)
        except Exception:
            output_shape = "N/A"
        layers_info.append(
            {
                "name": layer.name,
                "type": layer.__class__.__name__,
                "output_shape": output_shape,
                "params": int(layer.count_params()),
            }
        )

    trainable_params = int(
        sum(tf.keras.backend.count_params(w) for w in model.trainable_weights)
    )
    non_trainable_params = int(
        sum(tf.keras.backend.count_params(w) for w in model.non_trainable_weights)
    )
    return {
        "model_name": model.name,
        "layers": layers_info,
        "total_params": trainable_params + non_trainable_params,
        "trainable_params": trainable_params,
        "non_trainable_params": non_trainable_params,
    }


def train_and_evaluate(force_download: bool = False) -> Dict[str, Any]:
    """Execute end-to-end data prep, training, evaluation, and artifact saving."""
    set_reproducibility()
    SAVED_MODEL_DIR.mkdir(parents=True, exist_ok=True)
    TOKENIZER_DIR.mkdir(parents=True, exist_ok=True)

    dataset_path = ensure_enron_dataset(force_download=force_download)
    df, dataset_stats = load_and_prepare_dataset(dataset_path)

    # Stratified split: 70% train, 15% validation, 15% test
    X_train_text, X_temp_text, y_train, y_temp = train_test_split(
        df["cleaned_text"].values,
        df["label"].values,
        test_size=0.30,
        random_state=RANDOM_SEED,
        stratify=df["label"].values,
    )
    X_val_text, X_test_text, y_val, y_test = train_test_split(
        X_temp_text,
        y_temp,
        test_size=0.50,
        random_state=RANDOM_SEED,
        stratify=y_temp,
    )

    logger.info(
        "Split sizes -> Train: %d | Validation: %d | Test: %d",
        len(X_train_text),
        len(X_val_text),
        len(X_test_text),
    )

    # Fit tokenizer ONLY on training data to guarantee zero data leakage
    tokenizer = Tokenizer(num_words=MAX_VOCAB_SIZE, oov_token="<OOV>")
    tokenizer.fit_on_texts(X_train_text)

    X_train_seq = pad_sequences(
        tokenizer.texts_to_sequences(X_train_text),
        maxlen=MAX_SEQUENCE_LENGTH,
        padding="post",
        truncating="post",
    )
    X_val_seq = pad_sequences(
        tokenizer.texts_to_sequences(X_val_text),
        maxlen=MAX_SEQUENCE_LENGTH,
        padding="post",
        truncating="post",
    )
    X_test_seq = pad_sequences(
        tokenizer.texts_to_sequences(X_test_text),
        maxlen=MAX_SEQUENCE_LENGTH,
        padding="post",
        truncating="post",
    )

    vocab_size = min(MAX_VOCAB_SIZE, len(tokenizer.word_index) + 1)
    model = build_bilstm_model(vocab_size=vocab_size)
    model.summary(print_fn=logger.info)

    early_stopping = EarlyStopping(
        monitor="val_loss",
        patience=3,
        restore_best_weights=True,
        verbose=1,
    )
    lr_scheduler = ReduceLROnPlateau(
        monitor="val_loss",
        factor=0.5,
        patience=2,
        min_lr=1e-5,
        verbose=1,
    )

    history = model.fit(
        X_train_seq,
        y_train,
        validation_data=(X_val_seq, y_val),
        epochs=MAX_EPOCHS,
        batch_size=BATCH_SIZE,
        callbacks=[early_stopping, lr_scheduler],
        verbose=1,
    )

    # Evaluate on train, validation, and held-out test splits using best restored weights
    train_probs = model.predict(X_train_seq, batch_size=256, verbose=0).ravel()
    val_probs = model.predict(X_val_seq, batch_size=256, verbose=0).ravel()
    test_probs = model.predict(X_test_seq, batch_size=256, verbose=0).ravel()

    train_preds = (train_probs >= 0.5).astype(int)
    val_preds = (val_probs >= 0.5).astype(int)
    test_preds = (test_probs >= 0.5).astype(int)

    train_acc = float(accuracy_score(y_train, train_preds))
    val_acc = float(accuracy_score(y_val, val_preds))
    test_acc = float(accuracy_score(y_test, test_preds))
    precision = float(precision_score(y_test, test_preds, zero_division=0))
    recall = float(recall_score(y_test, test_preds, zero_division=0))
    f1 = float(f1_score(y_test, test_preds, zero_division=0))
    roc_auc = float(roc_auc_score(y_test, test_probs))
    cm = confusion_matrix(y_test, test_preds, labels=[0, 1])
    tn, fp, fn, tp = (int(cm[0, 0]), int(cm[0, 1]), int(cm[1, 0]), int(cm[1, 1]))

    history_records = []
    epochs_run = len(history.history.get("loss", []))
    for i in range(epochs_run):
        history_records.append(
            {
                "epoch": i + 1,
                "loss": round(float(history.history["loss"][i]), 5),
                "val_loss": round(float(history.history["val_loss"][i]), 5),
                "accuracy": round(float(history.history["accuracy"][i]), 5),
                "val_accuracy": round(float(history.history["val_accuracy"][i]), 5),
            }
        )

    # Save Keras model and JSON tokenizer
    model.save(MODEL_PATH)
    TOKENIZER_PATH.write_text(tokenizer.to_json(), encoding="utf-8")

    metadata: Dict[str, Any] = {
        "algorithm": "Bidirectional LSTM Neural Network (TensorFlow / Keras)",
        "framework": f"TensorFlow {tf.__version__}",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            **dataset_stats,
            "train_size": int(len(X_train_text)),
            "validation_size": int(len(X_val_text)),
            "test_size": int(len(X_test_text)),
            "split_ratio": "70% Train / 15% Validation / 15% Test (Stratified)",
            "preprocessing": [
                "Merge email subject and message body",
                "Decode HTML entities & strip HTML tags",
                "Remove Subject prefix artifacts & lowercase text",
                "Remove punctuation and non-alphanumeric symbols",
                "Filter English stopwords",
                "Deduplicate records prior to splitting (zero leakage)",
                f"Tokenize (max vocab {MAX_VOCAB_SIZE}) & post-pad to {MAX_SEQUENCE_LENGTH} tokens",
            ],
        },
        "hyperparameters": {
            "max_vocab_size": MAX_VOCAB_SIZE,
            "actual_vocab_size": vocab_size,
            "total_word_index": len(tokenizer.word_index),
            "max_sequence_length": MAX_SEQUENCE_LENGTH,
            "embedding_dim": EMBEDDING_DIM,
            "lstm_units": LSTM_UNITS,
            "bidirectional": True,
            "batch_size": BATCH_SIZE,
            "epochs_trained": epochs_run,
            "max_epochs": MAX_EPOCHS,
            "optimizer": "Adam (lr=0.001)",
            "loss_function": "Binary Crossentropy",
            "classification_threshold": 0.5,
        },
        "metrics": {
            "training_accuracy": round(train_acc, 6),
            "validation_accuracy": round(val_acc, 6),
            "test_accuracy": round(test_acc, 6),
            "precision": round(precision, 6),
            "recall": round(recall, 6),
            "f1_score": round(f1, 6),
            "roc_auc": round(roc_auc, 6),
            "confusion_matrix": {
                "matrix": [[tn, fp], [fn, tp]],
                "true_negative": tn,
                "false_positive": fp,
                "false_negative": fn,
                "true_positive": tp,
                "labels": ["HAM (0)", "SPAM (1)"],
            },
            "training_history": history_records,
        },
        "architecture": extract_architecture_info(model),
        "artifacts": {
            "model_file": str(MODEL_PATH.relative_to(BASE_DIR)),
            "tokenizer_file": str(TOKENIZER_PATH.relative_to(BASE_DIR)),
        },
    }

    METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logger.info("Saved model to %s", MODEL_PATH)
    logger.info("Saved tokenizer to %s", TOKENIZER_PATH)
    logger.info("Saved evaluation metadata to %s", METADATA_PATH)
    logger.info(
        "Test Metrics -> Accuracy: %.4f | Precision: %.4f | Recall: %.4f | F1: %.4f | ROC-AUC: %.4f",
        test_acc,
        precision,
        recall,
        f1,
        roc_auc,
    )
    return metadata


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    train_and_evaluate()
