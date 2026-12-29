import hashlib, json
from datetime import datetime
from flask import g
from models import (db, KnowledgeResource, ResourceVersion, VersionManifest,
                    Contribution, Review, AuditLog, Specialist, Certification,
                    ProjectMembership, Reservation, AssignmentRequest, Inspection, ConflictCase)

def log_audit(action, entity_type=None, entity_id=None, details=None):
    user = getattr(g, "user", None)
    log = AuditLog(
        user_id=user.id if user else None,
        username=user.username if user else "system",
        action=action, entity_type=entity_type,
        entity_id=entity_id, details=details,
    )
    db.session.add(log)

def sha256(text):
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()

def create_version(resource, content, scopes=None, user_id=None):
    """Create a new version (always draft) + mandatory 1:1 manifest."""
    scopes = scopes or {}
    last = ResourceVersion.query.filter_by(resource_id=resource.id) \
        .order_by(ResourceVersion.version_number.desc()).first()
    num = (last.version_number + 1) if last else 1
    h = sha256(content)
    v = ResourceVersion(
        resource_id=resource.id, version_number=num, content=content,
        content_hash=h, status="draft", created_by=user_id,
        client_scope=scopes.get("client_scope"),
        site_scope=scopes.get("site_scope"),
        equipment_scope=scopes.get("equipment_scope"),
        language_scope=scopes.get("language_scope", "en"),
    )
    db.session.add(v)
    db.session.flush()  # get v.id
    # Exactly one manifest per version
    manifest = VersionManifest(version_id=v.id, manifest_hash=h)
    db.session.add(manifest)
    return v

def can_publish(version):
    resource = KnowledgeResource.query.get(version.resource_id)
    if any(c.rights_status != "active" for c in resource.contributions):
        return False, "Contribution rights are incomplete (a withdrawal is pending)."
    approvals = Review.query.filter_by(version_id=version.id, decision="approve").count()
    if approvals < version.review_required:
        return False, f"Needs {version.review_required} independent approvals (has {approvals})."
    return True, "OK"

def is_contributor(resource, user_id):
    if resource.owner_id == user_id:
        return True
    return Contribution.query.filter_by(resource_id=resource.id, user_id=user_id).first() is not None

def check_suitability(specialist, assignment):
    """Return list of {criterion, passed, detail}."""
    checks = []
    # 1. Certifications valid throughout the assignment
    certs_ok = True
    bad = []
    for cert in specialist.certifications:
        if cert.expiry_date < assignment.end_date:
            certs_ok = False
            bad.append(f"{cert.name} expires {cert.expiry_date}")
    checks.append({"criterion": "Certifications valid throughout assignment",
                   "passed": certs_ok, "detail": "; ".join(bad) or "All certifications valid"})

    # 2. Project membership
    member = ProjectMembership.query.filter_by(
        specialist_id=specialist.id, project_id=assignment.project_id).first()
    checks.append({"criterion": "Project membership",
                   "passed": bool(member),
                   "detail": "Member of project" if member else "Not a member of project"})

    # 3. Client acceptance (separate from membership)
    checks.append({"criterion": "Client acceptance",
                   "passed": bool(specialist.client_accepted),
                   "detail": "Client accepted" if specialist.client_accepted else "Client has not accepted"})

    # 4. No overlapping confirmed reservations
    overlapping = Reservation.query.filter(
        Reservation.specialist_id == specialist.id,
        Reservation.status == "confirmed",
        Reservation.start_date <= assignment.end_date,
        Reservation.end_date >= assignment.start_date,
    ).first()
    checks.append({"criterion": "No overlapping confirmed reservations",
                   "passed": overlapping is None,
                   "detail": "No overlap" if not overlapping else f"Overlaps reservation #{overlapping.id}"})
    return checks

def skills_match(specialist, assignment):
    req = [s.strip().lower() for s in (assignment.required_skills or "").split(",") if s.strip()]
    have = [s.strip().lower() for s in (specialist.skills or "").split(",") if s.strip()]
    return all(r in have for r in req)

# ---------- SERIALISERS ----------
def user_dict(u):
    return {"id": u.id, "username": u.username, "full_name": u.full_name,
            "role": u.role, "email": u.email, "client_id": u.client_id}

def version_dict(v, include_reviews=False):
    d = {
        "id": v.id, "resource_id": v.resource_id, "version_number": v.version_number,
        "content": v.content, "content_hash": v.content_hash, "status": v.status,
        "created_at": v.created_at.isoformat() if v.created_at else None,
        "published_at": v.published_at.isoformat() if v.published_at else None,
        "review_required": v.review_required,
        "client_scope": v.client_scope, "site_scope": v.site_scope,
        "equipment_scope": v.equipment_scope, "language_scope": v.language_scope,
        "manifest": {"id": v.manifest.id, "manifest_hash": v.manifest.manifest_hash} if v.manifest else None,
        "approvals": Review.query.filter_by(version_id=v.id, decision="approve").count(),
    }
    if include_reviews:
        d["reviews"] = [review_dict(r) for r in v.reviews]
    return d

def review_dict(r):
    return {"id": r.id, "version_id": r.version_id, "reviewer_id": r.reviewer_id,
            "reviewer": r.reviewer.full_name if r.reviewer else "?",
            "decision": r.decision, "comment": r.comment,
            "created_at": r.created_at.isoformat() if r.created_at else None}

def resource_dict(r, with_versions=False):
    pub = [v for v in r.versions if v.status == "published"]
    latest = pub[-1] if pub else (r.versions[-1] if r.versions else None)
    d = {
        "id": r.id, "title": r.title, "description": r.description,
        "category": r.category, "status": r.status, "owner_id": r.owner_id,
        "owner": r.owner.full_name if r.owner else "?",
        "client_id": r.client_id, "project_id": r.project_id,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "version_count": len(r.versions),
        "latest_version": version_dict(latest) if latest else None,
    }
    if with_versions:
        d["versions"] = [version_dict(v, include_reviews=True) for v in r.versions]
        d["contributions"] = [contribution_dict(c) for c in r.contributions]
    return d

def contribution_dict(c):
    return {"id": c.id, "resource_id": c.resource_id, "user_id": c.user_id,
            "user": c.user.full_name if c.user else "?",
            "role": c.role, "rights_status": c.rights_status}

def specialist_dict(s):
    return {
        "id": s.id, "user_id": s.user_id,
        "name": s.user.full_name if s.user else "?",
        "username": s.user.username if s.user else "?",
        "specialty": s.specialty, "skills": s.skills,
        "experience_years": s.experience_years,
        "availability": s.availability,
        "client_accepted": s.client_accepted,
        "certifications": [{"id": c.id, "name": c.name,
                            "expiry_date": c.expiry_date.isoformat()} for c in s.certifications],
        "memberships": [m.project_id for m in s.memberships],
    }

def assignment_dict(a, with_reservations=False):
    d = {"id": a.id, "title": a.title, "project_id": a.project_id,
         "client_id": a.client_id, "required_skills": a.required_skills,
         "start_date": a.start_date.isoformat() if a.start_date else None,
         "end_date": a.end_date.isoformat() if a.end_date else None,
         "status": a.status,
         "created_at": a.created_at.isoformat() if a.created_at else None}
    if with_reservations:
        d["reservations"] = [reservation_dict(r) for r in a.reservations]
    return d

def reservation_dict(r):
    return {"id": r.id, "assignment_id": r.assignment_id, "specialist_id": r.specialist_id,
            "specialist": r.specialist.user.full_name if r.specialist and r.specialist.user else "?",
            "status": r.status,
            "start_date": r.start_date.isoformat() if r.start_date else None,
            "end_date": r.end_date.isoformat() if r.end_date else None}

def inspection_dict(i):
    return {"id": i.id, "uuid": i.uuid, "project_id": i.project_id,
            "engineer_id": i.engineer_id,
            "engineer": i.engineer.full_name if i.engineer else "?",
            "resource_version_id": i.resource_version_id,
            "observations": i.observations, "findings": i.findings,
            "signature_data": i.signature_data,
            "revision": i.revision, "status": i.status,
            "created_at": i.created_at.isoformat() if i.created_at else None,
            "synced_at": i.synced_at.isoformat() if i.synced_at else None}

def audit_dict(a):
    return {"id": a.id, "user_id": a.user_id, "username": a.username,
            "action": a.action, "entity_type": a.entity_type,
            "entity_id": a.entity_id, "details": a.details,
            "timestamp": a.timestamp.isoformat() if a.timestamp else None}

def conflict_dict(c):
    return {"id": c.id, "inspection_uuid": c.inspection_uuid,
            "existing_id": c.existing_id, "incoming_data": c.incoming_data,
            "status": c.status, "resolution": c.resolution,
            "created_at": c.created_at.isoformat() if c.created_at else None}