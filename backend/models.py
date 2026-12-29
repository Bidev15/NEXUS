from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()

# ---------- USERS & ROLES ----------
ROLES = [
    "Employee", "Partner Engineer", "Project Manager", "Field Engineer",
    "Specialist", "Client Representative", "Knowledge Steward",
    "Independent Reviewer", "Administrator", "Auditor", "Management",
]

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    full_name = db.Column(db.String(200))
    email = db.Column(db.String(200))
    role = db.Column(db.String(60), nullable=False)
    token = db.Column(db.String(120), unique=True, index=True)
    client_id = db.Column(db.Integer)  # for Client Representatives

# ---------- KNOWLEDGE ----------
class KnowledgeResource(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(300), nullable=False)
    description = db.Column(db.Text)
    category = db.Column(db.String(100))
    owner_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    client_id = db.Column(db.Integer)
    project_id = db.Column(db.Integer)
    status = db.Column(db.String(40), default="draft")  # draft|in_review|approved|published|rejected
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    owner = db.relationship("User", foreign_keys=[owner_id])
    versions = db.relationship("ResourceVersion", backref="resource",
                               cascade="all, delete-orphan", order_by="ResourceVersion.version_number")
    contributions = db.relationship("Contribution", backref="resource", cascade="all, delete-orphan")

class ResourceVersion(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    resource_id = db.Column(db.Integer, db.ForeignKey("knowledge_resource.id"), nullable=False)
    version_number = db.Column(db.Integer, nullable=False)
    content = db.Column(db.Text)
    content_hash = db.Column(db.String(64))
    status = db.Column(db.String(40), default="draft")
    created_by = db.Column(db.Integer, db.ForeignKey("user.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    published_at = db.Column(db.DateTime)
    published_by = db.Column(db.Integer, db.ForeignKey("user.id"))
    review_required = db.Column(db.Integer, default=2)
    client_scope = db.Column(db.String(120))
    site_scope = db.Column(db.String(120))
    equipment_scope = db.Column(db.String(120))
    language_scope = db.Column(db.String(20), default="en")

    manifest = db.relationship("VersionManifest", backref="version",
                               uselist=False, cascade="all, delete-orphan")
    reviews = db.relationship("Review", backref="version", cascade="all, delete-orphan")

class VersionManifest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    version_id = db.Column(db.Integer, db.ForeignKey("resource_version.id"), unique=True, nullable=False)
    manifest_hash = db.Column(db.String(64))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

class Contribution(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    resource_id = db.Column(db.Integer, db.ForeignKey("knowledge_resource.id"), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    role = db.Column(db.String(40), default="contributor")  # owner|contributor
    rights_status = db.Column(db.String(40), default="active")  # active|withdrawn|pending_withdrawal
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship("User")

class Review(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    version_id = db.Column(db.Integer, db.ForeignKey("resource_version.id"), nullable=False)
    reviewer_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    decision = db.Column(db.String(40))  # approve|reject|request_changes
    comment = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    reviewer = db.relationship("User")

# ---------- SPECIALISTS ----------
class Specialist(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    specialty = db.Column(db.String(200))
    skills = db.Column(db.Text)  # comma separated
    experience_years = db.Column(db.Integer, default=0)
    availability = db.Column(db.String(40), default="available")  # available|assigned|unavailable
    client_accepted = db.Column(db.Boolean, default=False)

    user = db.relationship("User")
    certifications = db.relationship("Certification", backref="specialist", cascade="all, delete-orphan")
    memberships = db.relationship("ProjectMembership", backref="specialist", cascade="all, delete-orphan")

class Certification(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    specialist_id = db.Column(db.Integer, db.ForeignKey("specialist.id"), nullable=False)
    name = db.Column(db.String(200), nullable=False)
    expiry_date = db.Column(db.Date, nullable=False)

class ProjectMembership(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    specialist_id = db.Column(db.Integer, db.ForeignKey("specialist.id"), nullable=False)
    project_id = db.Column(db.Integer, nullable=False)

# ---------- ASSIGNMENTS ----------
class AssignmentRequest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    project_id = db.Column(db.Integer)
    client_id = db.Column(db.Integer)
    required_skills = db.Column(db.Text)
    start_date = db.Column(db.Date)
    end_date = db.Column(db.Date)
    status = db.Column(db.String(40), default="open")  # open|filled|closed
    created_by = db.Column(db.Integer, db.ForeignKey("user.id"))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    reservations = db.relationship("Reservation", backref="assignment", cascade="all, delete-orphan")

class Reservation(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    assignment_id = db.Column(db.Integer, db.ForeignKey("assignment_request.id"), nullable=False)
    specialist_id = db.Column(db.Integer, db.ForeignKey("specialist.id"), nullable=False)
    status = db.Column(db.String(40), default="confirmed")  # confirmed|replaced|closed
    start_date = db.Column(db.Date)
    end_date = db.Column(db.Date)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    specialist = db.relationship("Specialist")

# ---------- FIELD INSPECTIONS ----------
class Inspection(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    uuid = db.Column(db.String(100), unique=True, nullable=False, index=True)
    project_id = db.Column(db.Integer)
    engineer_id = db.Column(db.Integer, db.ForeignKey("user.id"))
    resource_version_id = db.Column(db.Integer, db.ForeignKey("resource_version.id"))
    observations = db.Column(db.Text)
    findings = db.Column(db.Text)
    signature_data = db.Column(db.Text)  # base64 PNG
    revision = db.Column(db.Integer, default=1)
    status = db.Column(db.String(40), default="submitted")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    synced_at = db.Column(db.DateTime)

    engineer = db.relationship("User")
    resource_version = db.relationship("ResourceVersion")

class ConflictCase(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    inspection_uuid = db.Column(db.String(100))
    existing_id = db.Column(db.Integer)
    incoming_data = db.Column(db.Text)
    status = db.Column(db.String(40), default="open")  # open|resolved
    resolution = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

# ---------- AUDIT ----------
class AuditLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer)
    username = db.Column(db.String(120))
    action = db.Column(db.String(120))
    entity_type = db.Column(db.String(120))
    entity_id = db.Column(db.Integer)
    details = db.Column(db.Text)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)