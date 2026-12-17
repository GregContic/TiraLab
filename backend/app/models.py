from sqlalchemy import Integer, String, Boolean, Float
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

class Shot(Base):
    __tablename__ = "shots"
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player: Mapped[str] = mapped_column(String(100), index=True)
    team: Mapped[str] = mapped_column(String(10), default="")
    season: Mapped[str] = mapped_column(String(9), index=True)
    game_date: Mapped[str] = mapped_column(String(20), default="")
    period: Mapped[int] = mapped_column(Integer, default=1)
    shot_type: Mapped[str] = mapped_column(String(10), default="2PT")
    zone: Mapped[str] = mapped_column(String(60), default="Unknown")
    x: Mapped[float] = mapped_column(Float)
    y: Mapped[float] = mapped_column(Float)
    made: Mapped[bool] = mapped_column(Boolean, default=False)
