"""Evidence storage. Real adapter: Azure Blob Storage (private container). Local: files under LOCAL_STORAGE_PATH.

Callers store bytes with ``put`` and get back an opaque key (kept in ``DocumentEvidence.storage_key``),
then read them with ``get``. Keys look like ``<prefix>/<yyyy>/<mm>/<uuid>.<ext>``; they never contain ``|``
because the WhatsApp simulator embeds them in a ``sim:<key>|<mime>`` media identifier.
"""

import mimetypes
import re
import uuid
from datetime import UTC, datetime
from functools import lru_cache
from pathlib import Path
from typing import Protocol

from app.core.config import get_settings

_SAFE_PREFIX = re.compile(r"^[A-Za-z0-9_\-]+(/[A-Za-z0-9_\-]+)*$")
_EXTENSIONS = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "audio/ogg": ".ogg",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
    "audio/mp4": ".m4a",
    "audio/aac": ".aac",
}


class StorageError(Exception):
    pass


class StorageClient(Protocol):
    name: str

    def put(self, data: bytes, mime_type: str, prefix: str = "") -> str: ...

    def get(self, key: str) -> bytes: ...


def _new_key(mime_type: str, prefix: str) -> str:
    if prefix and not _SAFE_PREFIX.match(prefix):
        raise StorageError("Prefijo de almacenamiento inválido.")
    mime = mime_type.split(";")[0].strip().lower()
    ext = _EXTENSIONS.get(mime) or mimetypes.guess_extension(mime) or ".bin"
    now = datetime.now(UTC)
    parts = [prefix] if prefix else []
    parts += [f"{now:%Y}", f"{now:%m}", f"{uuid.uuid4().hex}{ext}"]
    return "/".join(parts)


def _validate_key(key: str) -> None:
    parts = key.split("/")
    if not key or key.startswith("/") or "\\" in key or "|" in key or any(p in ("", ".", "..") for p in parts):
        raise StorageError("Clave de almacenamiento inválida.")


class LocalStorageClient:
    name = "local"

    def __init__(self, root: str | None = None) -> None:
        self.root = Path(root or get_settings().local_storage_path).resolve()

    def _path(self, key: str) -> Path:
        _validate_key(key)
        path = (self.root / key).resolve()
        if not path.is_relative_to(self.root):
            raise StorageError("Clave de almacenamiento inválida.")
        return path

    def put(self, data: bytes, mime_type: str, prefix: str = "") -> str:
        key = _new_key(mime_type, prefix)
        path = self._path(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(path.name + ".tmp")
        tmp.write_bytes(data)
        tmp.replace(path)
        return key

    def get(self, key: str) -> bytes:
        path = self._path(key)
        try:
            return path.read_bytes()
        except FileNotFoundError as exc:
            raise StorageError("Archivo no encontrado en el almacenamiento.") from exc


class AzureBlobStorageClient:
    name = "azure"

    def __init__(self) -> None:
        from azure.storage.blob import BlobServiceClient

        settings = get_settings()
        if not settings.azure_storage_connection_string:
            raise StorageError("Falta AZURE_STORAGE_CONNECTION_STRING.")
        service = BlobServiceClient.from_connection_string(settings.azure_storage_connection_string)
        self._container = service.get_container_client(settings.azure_storage_container)

    def put(self, data: bytes, mime_type: str, prefix: str = "") -> str:
        from azure.core.exceptions import AzureError
        from azure.storage.blob import ContentSettings

        key = _new_key(mime_type, prefix)
        try:
            self._container.upload_blob(
                key, data, overwrite=False,
                content_settings=ContentSettings(content_type=mime_type.split(";")[0].strip()),
            )
        except AzureError as exc:
            raise StorageError("No se pudo guardar el archivo en Azure Blob Storage.") from exc
        return key

    def get(self, key: str) -> bytes:
        from azure.core.exceptions import AzureError, ResourceNotFoundError

        _validate_key(key)
        try:
            return self._container.download_blob(key).readall()
        except ResourceNotFoundError as exc:
            raise StorageError("Archivo no encontrado en el almacenamiento.") from exc
        except AzureError as exc:
            raise StorageError("No se pudo leer el archivo de Azure Blob Storage.") from exc


@lru_cache
def get_storage() -> StorageClient:
    if get_settings().storage_provider == "azure":
        return AzureBlobStorageClient()
    return LocalStorageClient()
