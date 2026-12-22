import os
from pathlib import Path
from typing import Optional

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import sessionmaker


def _load_dotenv_if_present(env_path: Optional[Path]) -> None:
    """Populate os.environ with entries from .env without overriding existing keys."""
    if not env_path or not env_path.exists():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


BASE_DIR = Path(__file__).resolve().parent


def _load_env_chain() -> None:
    for parent in [BASE_DIR] + list(BASE_DIR.parents):
        candidate = parent / ".env"
        if candidate.exists():
            _load_dotenv_if_present(candidate)
            return


# .env は任意。DATA_DB_URL が未設定でも import / バックエンド起動は失敗させず、
# Stage 8（MySQL取込）だけをスキップできるよう、エンジン生成は遅延させる。
_engine: Optional[Engine] = None
_SessionLocal = None


def get_db_url() -> Optional[str]:
    """DATA_DB_URL を返す（未設定なら None）。.env は必要になった時点で読む。"""
    if not os.getenv("DATA_DB_URL"):
        _load_env_chain()
    return os.getenv("DATA_DB_URL") or None


def is_db_configured() -> bool:
    """Stage 8（MySQL取込）を実行できる設定があるかどうか。"""
    return get_db_url() is not None


def get_engine() -> Engine:
    """SQLAlchemyエンジンを返す。DATA_DB_URL 未設定時はここで初めて例外にする。"""
    global _engine, _SessionLocal
    if _engine is None:
        db_url = get_db_url()
        if not db_url:
            raise RuntimeError(
                "DATA_DB_URL is not set. Stage 8 (MySQL import) requires it; "
                "set it in the environment or a .env file (see .env.example)."
            )
        _engine = create_engine(db_url, echo=False, pool_pre_ping=True, future=True)
        _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
    return _engine


def get_session():
    get_engine()
    return _SessionLocal()
