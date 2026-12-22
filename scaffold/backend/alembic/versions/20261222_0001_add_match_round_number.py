"""add explicit round number to existing matches

Revision ID: 20261222_0001
Revises:
Create Date: 2026-12-22
"""
from alembic import op
import sqlalchemy as sa

revision = "20261222_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("matches", sa.Column("round_number", sa.Integer(), nullable=True))
    op.execute(
        """
        UPDATE matches AS m
        SET round_number = ranked.rn
        FROM (
            SELECT id,
                   ROW_NUMBER() OVER (
                       PARTITION BY session_id
                       ORDER BY played_at ASC, id ASC
                   ) AS rn
            FROM matches
        ) AS ranked
        WHERE m.id = ranked.id
        """
    )
    op.alter_column("matches", "round_number", existing_type=sa.Integer(), nullable=False)
    op.create_check_constraint("ck_matches_round_number_positive", "matches", "round_number >= 1")
    op.create_unique_constraint("uq_matches_session_round", "matches", ["session_id", "round_number"])


def downgrade() -> None:
    op.drop_constraint("uq_matches_session_round", "matches", type_="unique")
    op.drop_constraint("ck_matches_round_number_positive", "matches", type_="check")
    op.drop_column("matches", "round_number")
