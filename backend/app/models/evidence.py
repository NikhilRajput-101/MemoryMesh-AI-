
from sqlalchemy import (
    Column, Integer, Text, String,
    DateTime, ForeignKey, CheckConstraint
)

from app.database.session import Base, utc_now


class MemoryEvidence(Base):
    __tablename__ = "memory_evidence"

    id = Column(Integer, primary_key=True, index=True)

    memory_id = Column(
        Integer,
        ForeignKey("memories.id"),
        nullable=False,
        index=True
    )

    source_id = Column(
        Integer,
        ForeignKey("sources.id"),
        nullable=False,
        index=True
    )

    raw_text = Column(Text, nullable=False)

    evidence_type = Column(
        String(50),
        default="supporting",
        nullable=False
    )

    observed_at = Column(DateTime, nullable=True)

    received_at = Column(
        DateTime, default=utc_now, nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "evidence_type IN "
            "('supporting', 'contradicting', 'neutral')",
            name="check_evidence_type"
        ),
    )
