from __future__ import annotations

from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, HttpUrl

TrackType = Literal["CSE", "AI_ML", "ECE_EE"]
InstType = Literal["IIT", "IIIT", "IISc", "NIT", "IGDTUW", "DTU", "STATE_TECH", "GLOBAL", "public", "global"]
StatusType = Literal["active", "stale"]
ProjectStatusType = Literal["ongoing", "past", "unknown"]
SourceType = Literal["faculty_directory", "program_portal", "openings_board", "lab_page"]
ProgramType = Literal[
    "SURGE",
    "SPARK",
    "SFP",
    "SURE",
    "SRFP",
    "SFRF",
    "SURP",
    "SPURS",
    "IRCC",
    "REU",
]
ResearchDomainType = Literal[
    "AI_FOUNDATION_MODELS",
    "VISION_GRAPHICS_XR",
    "ROBOTICS_EMBODIED_AI",
    "SYSTEMS_CLOUD_COMPILERS",
    "SECURITY_PRIVACY",
    "DATA_DB_IR",
    "THEORY_QUANTUM",
    "HCI_COMPUTATIONAL_SOCIAL",
    "HARDWARE_CHIPS_PHOTONICS",
    "BIO_SCIENCE_AI",
]


class ProjectItem(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(..., min_length=2)
    status: ProjectStatusType = "unknown"
    source_url: HttpUrl | None = None


class ProfessorRecord(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    source_key: str = Field(..., min_length=4)
    full_name: str = Field(..., min_length=2)
    designation: str | None = None
    institution: str
    institution_short: str
    institution_type: InstType = "public"
    state_or_city: str | None = None
    country: str = "India"
    department_raw: str
    tracks: list[TrackType] = Field(default_factory=list)
    research_areas: list[str] = Field(default_factory=list)
    research_domains: list[ResearchDomainType] = Field(default_factory=list)
    programs: list[ProgramType | str] = Field(default_factory=list)
    lab_name: str | None = None
    projects: list[ProjectItem] = Field(default_factory=list)
    opening_summary: str | None = None
    email: EmailStr | None = None
    profile_url: HttpUrl
    scholar_or_dblp_url: HttpUrl | None = None
    accepting_students: bool | None = None
    embedding_text: str
    source: str
    source_type: SourceType | None = None
    source_url: HttpUrl
    scraped_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    raw_hash: str
    status: StatusType = "active"


class ScrapeRunManifest(BaseModel):
    run_id: str
    collection: str = "professors"
    scope: str = "india_and_global_cs_ai_ece"
    started_at: datetime
    finished_at: datetime
    fetched_count: int = 0
    valid_count: int = 0
    upserted_count: int = 0
    modified_count: int = 0
    error_count: int = 0
    errors: list[dict] = Field(default_factory=list)