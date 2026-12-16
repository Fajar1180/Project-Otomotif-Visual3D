"""Alembic environment configuration."""
import os
import sys
from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool
from alembic import context

# Add backend to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..'))

from models import Base, Vehicle, Symptom, Diagnosis, SparePart, Workshop, SymptomDiagnosisMap, DiagnosisPartMap

# Minimal shim so migration 001 (postgresql.ARRAY) compiles on SQLite when
# running alembic offline/online tests against sqlite://. Real Postgres deploys
# use the native ARRAY type and never hit this branch.
try:
    from sqlalchemy.dialects.sqlite.base import SQLiteTypeCompiler
    if not hasattr(SQLiteTypeCompiler, "_visit_ARRAY_shim"):
        def _visit_ARRAY_shim(self, type_, **kw):
            return "TEXT"
        SQLiteTypeCompiler._visit_ARRAY_shim = _visit_ARRAY_shim
        SQLiteTypeCompiler.visit_ARRAY = _visit_ARRAY_shim
except Exception:  # pragma: no cover - shim best effort
    pass

# this is the Alembic Config object
config = context.config

# Interpret the config file for Python logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# Set target metadata for autogenerate
target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode."""
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()