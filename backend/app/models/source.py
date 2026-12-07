
from sqlalchemy import (
    Column, Integer, String, Float,
    DateTime, CheckConstraint, UniqueConstraint
)

from app.database.session import Base, utc_now


class Source(Base):
    __tablename__ = "sources"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(255), nullable=False)

    source_type = Column(String(100), nullable=False)

    reliability = Column(Float, default=0.5, nullable=False)

    created_at = Column(DateTime, default=utc_now, nullable=False)

    __table_args__ = (
        CheckConstraint(
            "reliability >= 0 AND reliability <= 1",
            name="check_source_reliability"
        ),
        UniqueConstraint(
            "name", "source_type",
            name="unique_source"
        ),
    )
