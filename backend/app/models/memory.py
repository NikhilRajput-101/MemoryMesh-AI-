
from sqlalchemy import (
    Column, Integer, String, Text,
    Float, DateTime, CheckConstraint, Index
)

from app.database.session import Base, utc_now


class Memory(Base):
    __tablename__ = "memories"

    id = Column(Integer, primary_key=True, index=True)

    entity = Column(String(255), nullable=False, index=True)

    attribute = Column(String(255), nullable=False, index=True)

    value = Column(Text, nullable=False)

    context = Column(Text, default="general", nullable=False)

    status = Column(
        String(50),
        default="pending",
        nullable=False,
        index=True
    )

    confidence = Column(Float, nullable=True)

    valid_from = Column(DateTime, nullable=True)

    valid_to = Column(DateTime, nullable=True)

    created_at = Column(
        DateTime, default=utc_now, nullable=False
    )

    updated_at = Column(
        DateTime,
        default=utc_now,
        onupdate=utc_now,
        nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "confidence >= 0 AND confidence <= 1",
            name="check_memory_confidence"
        ),

        CheckConstraint(
            "status IN ('pending', 'active', 'historical', "
            "'disputed', 'rejected', 'quarantined')",
            name="check_memory_status"
        ),

        CheckConstraint(
            "valid_to IS NULL OR "
            "(valid_from IS NOT NULL AND valid_to > valid_from)",
            name="check_memory_validity"
        ),

        Index(
            "idx_memory_lookup",
            "entity", "attribute", "status"
        ),
    )
