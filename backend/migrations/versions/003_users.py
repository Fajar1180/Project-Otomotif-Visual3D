# revision identity, used by Alembic.
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '003_users'
down_revision = '002_users'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add favorite_vehicle and location columns to users table
    op.add_column(
        "users",
        sa.Column("favorite_vehicle", sa.String(100), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column("location", sa.String(200), nullable=True),
    )
    # Make hashed_password nullable for Google OAuth users (no password)
    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(255),
        nullable=True,
    )


def downgrade() -> None:
    # Remove columns
    op.drop_column("users", "location")
    op.drop_column("users", "favorite_vehicle")
    # Restore hashed_password non-nullable
    op.alter_column(
        "users",
        "hashed_password",
        existing_type=sa.String(255),
        nullable=False,
    )
