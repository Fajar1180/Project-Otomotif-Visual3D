"""Tambah kolom search_keyword + source_url dan tabel purchase_link_clicks.

Revision ID: 003_purchase_links
Revises: 002_users
Create Date: 2026-12-16 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = '003_purchase_links'
down_revision = '002_users'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Kolom pengganti pencarian link pembelian (SRS v1.1)
    op.add_column('spare_parts', sa.Column('search_keyword', sa.String(255), nullable=True))
    op.add_column('spare_parts', sa.Column('source_url', sa.Text(), nullable=True))

    # Backfill dari kolom lama bila ada: keyword diambil dari part_name,
    # source_url diambil dari default_shopee_url bila tersedia.
    # Kolom lama (shopee_item_id/shopee_shop_id/default_shopee_url) TIDAK
    # di-drop di migration ini: pertahankan kompatibilitas mundur dengan code
    # lama (routes/shopee, diagnosis, 3d, seed) hingga drop terpencil di
    # versi nanti setelah semua referensi dipindahkan.
    op.execute(
        "UPDATE spare_parts SET search_keyword = part_name WHERE search_keyword IS NULL"
    )
    op.execute(
        "UPDATE spare_parts SET source_url = default_shopee_url "
        "WHERE source_url IS NULL AND default_shopee_url IS NOT NULL"
    )

    # Tabel analitik klik link pembelian
    op.create_table(
        'purchase_link_clicks',
        sa.Column('id', sa.String(36), nullable=False),
        sa.Column('spare_part_id', sa.String(36), nullable=True, index=True),
        sa.Column('keyword', sa.String(255), nullable=False),
        sa.Column('platform', sa.String(50), nullable=False, server_default='google'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=True),
        sa.Column('ip_hash', sa.String(64), nullable=True),
        sa.Column('ua', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['spare_part_id'], ['spare_parts.id'], name='fk_purchase_link_clicks_spare_part_id'),
        sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    op.drop_table('purchase_link_clicks')
    op.drop_column('spare_parts', 'source_url')
    op.drop_column('spare_parts', 'search_keyword')
