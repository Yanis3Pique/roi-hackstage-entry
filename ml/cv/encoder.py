from contextlib import nullcontext

import numpy as np
import torch
import torch.nn.functional as F

from PIL import Image
from transformers import AutoModel, AutoProcessor


MODEL_ID = "google/siglip2-base-patch16-224"
EMBEDDING_DIM = 768


class SigLIPEncoder:
    def __init__(
        self,
        device: str | None = None,
        batch_size: int = 32,
        mixed_precision: bool = True,
    ):
        if batch_size < 1:
            raise ValueError("batch_size must be positive")

        self.device = torch.device(
            device or (
                "cuda" if torch.cuda.is_available()
                else "cpu"
            )
        )

        self.batch_size = batch_size

        self.use_mixed_precision = (
            mixed_precision
            and self.device.type == "cuda"
            and torch.cuda.is_bf16_supported()
        )

        self.processor = AutoProcessor.from_pretrained(
            MODEL_ID
        )

        self.model = AutoModel.from_pretrained(
            MODEL_ID,
            use_safetensors=True,
        ).to(self.device)

        self.model.eval()
        self.model.requires_grad_(False)

    def _precision_context(self):
        if self.use_mixed_precision:
            return torch.autocast(
                device_type="cuda",
                dtype=torch.bfloat16,
            )

        return nullcontext()

    @staticmethod
    def _normalize(features):
        if not isinstance(features, torch.Tensor):
            features = features.pooler_output

        features = features.float()
        if features.ndim != 2 or features.shape[-1] != EMBEDDING_DIM:
            raise ValueError("Expected embeddings with shape (N, 768)")
        norms = torch.linalg.vector_norm(features, dim=-1, keepdim=True)
        if not torch.isfinite(features).all() or not torch.isfinite(norms).all() or (norms <= 1e-12).any():
            raise ValueError("Non-finite or zero-norm embedding")
        features = F.normalize(features, p=2, dim=-1)
        return features.detach().cpu().numpy()

    @property
    def logit_scale(self) -> float:
        return float(
            self.model.logit_scale.detach().exp().item()
        )

    @torch.inference_mode()
    def encode_images(
        self,
        images: list[Image.Image],
    ) -> np.ndarray:

        if not images:
            return np.empty(
                (0, EMBEDDING_DIM),
                dtype=np.float32,
            )

        batches = []

        for start in range(0, len(images), self.batch_size):
            batch = images[start:start + self.batch_size]

            batch = [
                image.convert("RGB")
                for image in batch
            ]

            inputs = self.processor(
                images=batch,
                return_tensors="pt",
            ).to(self.device)

            with self._precision_context():
                features = self.model.get_image_features(
                    **inputs
                )

            batches.append(self._normalize(features))

        return np.concatenate(batches, axis=0)

    @torch.inference_mode()
    def encode_text(
        self,
        texts: list[str],
    ) -> np.ndarray:

        if not texts:
            return np.empty(
                (0, EMBEDDING_DIM),
                dtype=np.float32,
            )

        batches = []

        for start in range(0, len(texts), self.batch_size):
            batch = texts[start:start + self.batch_size]

            inputs = self.processor(
                text=batch,
                padding="max_length",
                max_length=64,
                truncation=True,
                return_tensors="pt",
            ).to(self.device)

            with self._precision_context():
                features = self.model.get_text_features(
                    **inputs
                )

            batches.append(self._normalize(features))

        return np.concatenate(batches, axis=0)

    @staticmethod
    def aggregate_frames(
        frame_embeddings: np.ndarray,
    ) -> np.ndarray:

        if (
            frame_embeddings.ndim != 2
            or frame_embeddings.shape[1] != EMBEDDING_DIM
            or len(frame_embeddings) == 0
        ):
            raise ValueError("Invalid frame embeddings")

        embedding = frame_embeddings.mean(axis=0)
        norm = np.linalg.norm(embedding)

        if not np.isfinite(norm) or norm < 1e-12:
            raise ValueError("Invalid aggregated embedding")

        return (embedding / norm).astype(np.float32)