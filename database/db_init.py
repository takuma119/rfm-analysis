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
REPO_ROOT = BASE_DIR.parent


def load_repo_dotenv() -> None:
    """リポジトリルートの .env だけを読み込む（親フォルダは探索しない）。

    無関係な上位フォルダの .env を拾わないよう、探索範囲は
    リポジトリルート直下の .env のみに限定する。.env が無ければ何もしない。
    既に設定済みの環境変数は上書きしない。
    """
    _load_dotenv_if_present(REPO_ROOT / ".env")


# .env は任意。DATA_DB_URL 未設定時はデフォルトでSQLiteファイル
# （<repo>/data/rfm.db）へ取込むため、設定なしでStage 8まで完走できる。
# 従来のMySQL方式に戻す場合は .env に
#   DATA_DB_URL=mysql+pymysql://<user>:<password>@localhost:3306/<database>
# を設定する。取込自体を止めたい場合は DATA_DB_URL=none（off / skip も可）。
DEFAULT_SQLITE_PATH = REPO_ROOT / "data" / "rfm.db"
_SKIP_VALUES = {"none", "off", "skip"}

_engine: Optional[Engine] = None
_SessionLocal = None


def get_db_url() -> Optional[str]:
    """使用するDB接続URLを返す。

    - DATA_DB_URL 設定時: その値（MySQL等、従来方式）
    - DATA_DB_URL=none/off/skip: None（Stage 8をスキップ）
    - 未設定: デフォルトのSQLiteファイル
    """
    load_repo_dotenv()
    value = (os.getenv("DATA_DB_URL") or "").strip()
    if value.lower() in _SKIP_VALUES:
        return None
    if value:
        return value
    return f"sqlite:///{DEFAULT_SQLITE_PATH.as_posix()}"


def is_db_configured() -> bool:
    """Stage 8（DB取込）を実行するかどうか（none指定時のみ False）。"""
    return get_db_url() is not None


def get_engine() -> Engine:
    """SQLAlchemyエンジンを返す（初回呼び出し時に生成）。"""
    global _engine, _SessionLocal
    if _engine is None:
        db_url = get_db_url()
        if not db_url:
            raise RuntimeError(
                "DATA_DB_URL is set to 'none'; DB import (Stage 8) is disabled."
            )
        if db_url.startswith("sqlite:///"):
            # SQLiteファイルの置き場（data/）が無ければ作る
            Path(db_url[len("sqlite:///"):]).parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(db_url, echo=False, pool_pre_ping=True, future=True)
        _SessionLocal = sessionmaker(bind=_engine, autoflush=False, autocommit=False)
    return _engine


def get_session():
    get_engine()
    return _SessionLocal()
