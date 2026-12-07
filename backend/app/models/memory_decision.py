
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    ForeignKey,
    JSON
)

from app.database.session import Base, utc_now


class MemoryDecision(Base):

    __tablename__ = "memory_decisions"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    memory_id = Column(
        Integer,
        ForeignKey("memories.id"),
        nullable=False,
        index=True
    )

    related_memory_id = Column(
        Integer,
        ForeignKey("memories.id"),
        nullable=True,
        index=True
    )

    action = Column(
        String(50),
        nullable=False
    )

    decision_data = Column(
        JSON,
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=utc_now,
        nullable=False
    )
