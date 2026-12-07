
from sqlalchemy import (
    Column, Integer, String, Float,
    DateTime, ForeignKey,
    CheckConstraint, UniqueConstraint
)

from app.database.session import Base, utc_now


class MemoryLink(Base):
    __tablename__ = "memory_links"

    id = Column(Integer, primary_key=True, index=True)

    from_memory_id = Column(
        Integer,
        ForeignKey("memories.id"),
        nullable=False,
        index=True
    )

    to_memory_id = Column(
        Integer,
        ForeignKey("memories.id"),
        nullable=False,
        index=True
    )

    relationship_type = Column(String(50), nullable=False)

    strength = Column(Float, nullable=True)

    created_at = Column(
        DateTime, default=utc_now, nullable=False
    )

    __table_args__ = (
        CheckConstraint(
            "from_memory_id != to_memory_id",
            name="check_no_self_link"
        ),

        CheckConstraint(
            "strength >= 0 AND strength <= 1",
            name="check_relationship_strength"
        ),

        CheckConstraint(
            "relationship_type IN "
            "('contradicts', 'supersedes', 'supports', "
            "'depends_on', 'related_to', 'duplicates')",
            name="check_relationship_type"
        ),

        UniqueConstraint(
            "from_memory_id",
            "to_memory_id",
            "relationship_type",
            name="unique_memory_relationship"
        ),
    )
