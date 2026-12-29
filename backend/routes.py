import uuid, json
from datetime import datetime, date
from functools import wraps
from flask import request, jsonify, g
from models import (db, User, KnowledgeResource, ResourceVersion, Contribution,
                    Review, Specialist, Certification, ProjectMembership,
                    AssignmentRequest, Reservation, Inspection, ConflictCase,
                    AuditLog, ROLES)
from services import (log_audit, create_version, can_publish, is_contributor,
                      check_suitability, skills_match, user_dict, version_dict,
                      resource_dict, specialist_dict, assignment_dict,
                      inspection_dict, audit_dict, conflict_dict, contribution_dict,
                      reservation_dict)

def register_routes(app):

    # ---------- AUTH ----------
    def _current():
        auth = request.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        return User.query.filter_by(token=auth[7:]).first()

    @app.before_request
    def _load_user():
        g.user = _current() if request.path.startswith("/api/") else None

    def require_auth(f):
        @wraps(f)
        def w(*a, **k):
            if not g.user:
                return jsonify({"error": "Unauthorized"}), 401
            return f(*a, **k)
        return w

    def require_roles(*roles):
        def deco(f):
            @wraps(f)
            def w(*a, **k):
                if not g.user:
                    return jsonify({"error": "Unauthorized"}), 401
                if g.user.role not in roles and "Administrator" not in roles:
                    return jsonify({"error": f"Forbidden – requires one of {list(roles)}"}), 403
                return f(*a, **k)
            return w
        return deco

    @app.post("/api/login")
    def login():
        data = request.json or {}
        u = User.query.filter_by(username=data.get("username")).first()
        if not u or u.password != data.get("password"):
            return jsonify({"error": "Invalid credentials"}), 401
        if not u.token:
            u.token = uuid.uuid4().hex
        db.session.commit()
        g.user = u
        log_audit("login", "user", u.id, f"{u.username} logged in")
        db.session.commit()
        return jsonify({"token": u.token, "user": user_dict(u)})

    @app.post("/api/logout")
    @require_auth
    def logout():
        log_audit("logout", "user", g.user.id)
        db.session.commit()
        return jsonify({"ok": True})

    @app.get("/api/me")
    @require_auth
    def me():
        return jsonify(user_dict(g.user))

    # ---------- DASHBOARD ----------
    @app.get("/api/dashboard")
    @require_auth
    def dashboard():
        user = g.user
        stats = {}
        if user.role in ("Administrator", "Management", "Auditor", "Knowledge Steward"):
            stats["total_resources"] = KnowledgeResource.query.count()
            stats["published_resources"] = KnowledgeResource.query.filter_by(status="published").count()
            stats["pending_reviews"] = ResourceVersion.query.filter_by(status="in_review").count()
            stats["active_specialists"] = Specialist.query.filter_by(availability="available").count()
            stats["active_assignments"] = AssignmentRequest.query.filter_by(status="open").count()
            stats["completed_inspections"] = Inspection.query.count()
            stats["pending_sync"] = ConflictCase.query.filter_by(status="open").count()
        if user.role in ("Independent Reviewer", "Knowledge Steward"):
            stats["my_queue"] = ResourceVersion.query.filter_by(status="in_review").count()
            stats["pending_publications"] = ResourceVersion.query.filter_by(status="approved").count()
        if user.role == "Field Engineer":
            stats["my_inspections"] = Inspection.query.filter_by(engineer_id=user.id).count()
            stats["assigned_projects"] = 1
        if user.role == "Project Manager":
            stats["my_assignments"] = AssignmentRequest.query.filter_by(created_by=user.id).count()
            stats["open_assignments"] = AssignmentRequest.query.filter_by(status="open").count()
            stats["available_specialists"] = Specialist.query.filter_by(availability="available").count()
        stats["recent_audit"] = [audit_dict(a) for a in
                                 AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(8)]
        stats["recent_resources"] = [resource_dict(r) for r in
                                     KnowledgeResource.query.order_by(KnowledgeResource.created_at.desc()).limit(5)]
        return jsonify(stats)

    # ---------- KNOWLEDGE ----------
    @app.get("/api/resources")
    @require_auth
    def list_resources():
        q = KnowledgeResource.query
        s = request.args.get("search", "").strip()
        if s:
            q = q.filter(KnowledgeResource.title.ilike(f"%{s}%") |
                         KnowledgeResource.description.ilike(f"%{s}%") |
                         KnowledgeResource.category.ilike(f"%{s}%"))
        status = request.args.get("status")
        if status:
            q = q.filter_by(status=status)
        # Client restriction: Client Representatives only see their own client's resources
        if g.user.role == "Client Representative" and g.user.client_id:
            q = q.filter((KnowledgeResource.client_id == g.user.client_id) |
                         (KnowledgeResource.client_id.is_(None)))
        resources = q.order_by(KnowledgeResource.created_at.desc()).all()
        return jsonify([resource_dict(r) for r in resources])

    @app.post("/api/resources")
    @require_roles("Employee", "Partner Engineer", "Specialist", "Knowledge Steward", "Administrator")
    def create_resource():
        data = request.json or {}
        if not data.get("title") or not data.get("content"):
            return jsonify({"error": "Title and content required"}), 400
        r = KnowledgeResource(
            title=data["title"], description=data.get("description", ""),
            category=data.get("category", "General"),
            owner_id=g.user.id, client_id=data.get("client_id"),
            project_id=data.get("project_id"), status="draft",
        )
        db.session.add(r); db.session.flush()
        v = create_version(r, data["content"], data, user_id=g.user.id)
        db.session.add(Contribution(resource_id=r.id, user_id=g.user.id, role="owner"))
        log_audit("resource_creation", "resource", r.id, f"Created '{r.title}'")
        log_audit("version_creation", "version", v.id, f"v{v.version_number}")
        db.session.commit()
        return jsonify(resource_dict(r, with_versions=True)), 201

    @app.get("/api/resources/<int:rid>")
    @require_auth
    def get_resource(rid):
        r = KnowledgeResource.query.get_or_404(rid)
        if g.user.role == "Client Representative" and g.user.client_id and \
           r.client_id and r.client_id != g.user.client_id:
            return jsonify({"error": "Forbidden"}), 403
        return jsonify(resource_dict(r, with_versions=True))

    @app.post("/api/resources/<int:rid>/versions")
    @require_roles("Employee", "Partner Engineer", "Specialist", "Knowledge Steward", "Administrator")
    def add_version(rid):
        r = KnowledgeResource.query.get_or_404(rid)
        data = request.json or {}
        if not data.get("content"):
            return jsonify({"error": "Content required"}), 400
        # Published versions cannot be edited; editing creates a new version
        v = create_version(r, data["content"], data, user_id=g.user.id)
        if r.owner_id != g.user.id:
            if not Contribution.query.filter_by(resource_id=r.id, user_id=g.user.id).first():
                db.session.add(Contribution(resource_id=r.id, user_id=g.user.id, role="contributor"))
        log_audit("version_creation", "version", v.id, f"v{v.version_number} for '{r.title}'")
        db.session.commit()
        return jsonify(version_dict(v)), 201

    @app.post("/api/versions/<int:vid>/submit")
    @require_roles("Employee", "Partner Engineer", "Specialist", "Knowledge Steward", "Administrator")
    def submit_for_review(vid):
        v = ResourceVersion.query.get_or_404(vid)
        if v.status != "draft":
            return jsonify({"error": "Only draft versions can be submitted"}), 400
        v.status = "in_review"
        v.resource.status = "in_review"
        log_audit("review_submit", "version", v.id, f"Submitted v{v.version_number}")
        db.session.commit()
        return jsonify({"ok": True})

    @app.post("/api/versions/<int:vid>/review")
    @require_roles("Independent Reviewer", "Knowledge Steward", "Administrator")
    def review_version(vid):
        v = ResourceVersion.query.get_or_404(vid)
        if v.status != "in_review":
            return jsonify({"error": "Version is not in review"}), 400
        resource = v.resource
        if is_contributor(resource, g.user.id):
            return jsonify({"error": "Contributors cannot approve or reject their own work"}), 403
        data = request.json or {}
        decision = data.get("decision")
        if decision not in ("approve", "reject", "request_changes"):
            return jsonify({"error": "Invalid decision"}), 400
        existing = Review.query.filter_by(version_id=vid, reviewer_id=g.user.id).first()
        if existing:
            return jsonify({"error": "You have already reviewed this version"}), 400
        approvals_before = Review.query.filter_by(version_id=vid, decision="approve").count()
        rev = Review(version_id=vid, reviewer_id=g.user.id,
                     decision=decision, comment=data.get("comment", ""))
        db.session.add(rev)
        if decision == "approve":
            if approvals_before + 1 >= v.review_required:
                v.status = "approved"
                resource.status = "approved"
        elif decision == "reject":
            v.status = "rejected"
            resource.status = "rejected"
        elif decision == "request_changes":
            v.status = "draft"
            resource.status = "draft"
        log_audit("review_decision", "version", v.id, f"{decision}: {data.get('comment','')}")
        db.session.commit()
        return jsonify({"ok": True, "version_status": v.status})

    @app.post("/api/versions/<int:vid>/publish")
    @require_roles("Knowledge Steward", "Administrator")
    def publish_version(vid):
        v = ResourceVersion.query.get_or_404(vid)
        if v.status != "approved":
            return jsonify({"error": "Only approved versions can be published"}), 400
        ok, msg = can_publish(v)
        if not ok:
            return jsonify({"error": msg}), 400
        v.status = "published"
        v.published_at = datetime.utcnow()
        v.published_by = g.user.id
        v.resource.status = "published"
        log_audit("publication", "version", v.id, f"Published v{v.version_number} of '{v.resource.title}'")
        db.session.commit()
        return jsonify({"ok": True})

    @app.get("/api/resources/<int:rid>/contributions")
    @require_auth
    def list_contributions(rid):
        r = KnowledgeResource.query.get_or_404(rid)
        return jsonify([contribution_dict(c) for c in r.contributions])

    @app.post("/api/resources/<int:rid>/contributions")
    @require_roles("Employee", "Partner Engineer", "Specialist", "Knowledge Steward", "Administrator")
    def add_contribution(rid):
        r = KnowledgeResource.query.get_or_404(rid)
        data = request.json or {}
        uid = data.get("user_id")
        if not uid:
            return jsonify({"error": "user_id required"}), 400
        if Contribution.query.filter_by(resource_id=rid, user_id=uid).first():
            return jsonify({"error": "Already a contributor"}), 400
        c = Contribution(resource_id=rid, user_id=uid, role=data.get("role", "contributor"))
        db.session.add(c)
        log_audit("contribution_add", "resource", rid, f"user {uid} added")
        db.session.commit()
        return jsonify(contribution_dict(c)), 201

    @app.post("/api/contributions/<int:cid>/withdraw")
    @require_auth
    def withdraw_contribution(cid):
        c = Contribution.query.get_or_404(cid)
        if c.user_id != g.user.id and g.user.role not in ("Administrator", "Knowledge Steward"):
            return jsonify({"error": "Forbidden"}), 403
        c.rights_status = "pending_withdrawal"
        log_audit("contribution_withdrawal", "contribution", c.id, "withdrawal requested")
        db.session.commit()
        return jsonify({"ok": True})

    # ---------- REVIEW QUEUE ----------
    @app.get("/api/reviews/queue")
    @require_roles("Independent Reviewer", "Knowledge Steward", "Administrator")
    def review_queue():
        versions = ResourceVersion.query.filter_by(status="in_review").all()
        out = []
        for v in versions:
            mine = Review.query.filter_by(version_id=v.id, reviewer_id=g.user.id).first()
            if mine:
                continue
            out.append({
                **version_dict(v),
                "resource_title": v.resource.title,
                "resource_owner": v.resource.owner.full_name if v.resource.owner else "?",
                "already_contributor": is_contributor(v.resource, g.user.id),
            })
        return jsonify(out)

    @app.get("/api/reviews/pending-publication")
    @require_roles("Knowledge Steward", "Administrator")
    def pending_publications():
        versions = ResourceVersion.query.filter_by(status="approved").all()
        out = []
        for v in versions:
            ok, msg = can_publish(v)
            out.append({**version_dict(v), "resource_title": v.resource.title,
                        "publish_ok": ok, "publish_message": msg})
        return jsonify(out)

    # ---------- SPECIALISTS ----------
    @app.get("/api/specialists")
    @require_auth
    def list_specialists():
        return jsonify([specialist_dict(s) for s in Specialist.query.all()])

    @app.post("/api/specialists")
    @require_roles("Project Manager", "Administrator")
    def create_specialist():
        data = request.json or {}
        uid = data.get("user_id")
        if not uid:
            return jsonify({"error": "user_id required"}), 400
        if Specialist.query.filter_by(user_id=uid).first():
            return jsonify({"error": "Specialist profile already exists"}), 400
        s = Specialist(
            user_id=uid, specialty=data.get("specialty", ""),
            skills=data.get("skills", ""),
            experience_years=data.get("experience_years", 0),
            client_accepted=bool(data.get("client_accepted", False)),
        )
        db.session.add(s); db.session.commit()
        log_audit("specialist_creation", "specialist", s.id, s.user.full_name)
        db.session.commit()
        return jsonify(specialist_dict(s)), 201

    @app.post("/api/specialists/<int:sid>/certifications")
    @require_roles("Project Manager", "Administrator")
    def add_cert(sid):
        s = Specialist.query.get_or_404(sid)
        data = request.json or {}
        if not data.get("name") or not data.get("expiry_date"):
            return jsonify({"error": "name and expiry_date required"}), 400
        exp = datetime.strptime(data["expiry_date"], "%Y-%m-%d").date()
        c = Certification(specialist_id=sid, name=data["name"], expiry_date=exp)
        db.session.add(c); db.session.commit()
        return jsonify({"id": c.id, "name": c.name, "expiry_date": c.expiry_date.isoformat()}), 201

    @app.post("/api/specialists/<int:sid>/memberships")
    @require_roles("Project Manager", "Administrator")
    def add_membership(sid):
        s = Specialist.query.get_or_404(sid)
        data = request.json or {}
        pid = data.get("project_id")
        if not pid:
            return jsonify({"error": "project_id required"}), 400
        if ProjectMembership.query.filter_by(specialist_id=sid, project_id=pid).first():
            return jsonify({"error": "Already a member"}), 400
        m = ProjectMembership(specialist_id=sid, project_id=pid)
        db.session.add(m); db.session.commit()
        return jsonify({"ok": True})

    # ---------- ASSIGNMENTS ----------
    @app.get("/api/assignments")
    @require_auth
    def list_assignments():
        return jsonify([assignment_dict(a, with_reservations=True)
                        for a in AssignmentRequest.query.order_by(AssignmentRequest.created_at.desc()).all()])

    @app.post("/api/assignments")
    @require_roles("Project Manager", "Administrator")
    def create_assignment():
        data = request.json or {}
        try:
            sd = datetime.strptime(data["start_date"], "%Y-%m-%d").date()
            ed = datetime.strptime(data["end_date"], "%Y-%m-%d").date()
        except Exception:
            return jsonify({"error": "Invalid dates"}), 400
        if ed < sd:
            return jsonify({"error": "End date before start date"}), 400
        a = AssignmentRequest(
            title=data.get("title", "Untitled"), project_id=data.get("project_id"),
            client_id=data.get("client_id"), required_skills=data.get("required_skills", ""),
            start_date=sd, end_date=ed, created_by=g.user.id, status="open",
        )
        db.session.add(a); db.session.commit()
        log_audit("assignment_creation", "assignment", a.id, a.title)
        db.session.commit()
        return jsonify(assignment_dict(a, with_reservations=True)), 201

    @app.get("/api/assignments/<int:aid>/candidates")
    @require_roles("Project Manager", "Administrator")
    def candidates(aid):
        a = AssignmentRequest.query.get_or_404(aid)
        out = []
        for sp in Specialist.query.all():
            checks = check_suitability(sp, a)
            sm = skills_match(sp, a)
            out.append({
                "id": sp.id, "name": sp.user.full_name, "skills": sp.skills,
                "specialty": sp.specialty, "availability": sp.availability,
                "skills_match": sm, "checks": checks,
                "suitable": sm and all(c["passed"] for c in checks),
            })
        out.sort(key=lambda x: (not x["suitable"],))
        return jsonify(out)

    @app.post("/api/assignments/<int:aid>/reserve")
    @require_roles("Project Manager", "Administrator")
    def reserve(aid):
        a = AssignmentRequest.query.get_or_404(aid)
        data = request.json or {}
        sp = Specialist.query.get_or_404(data.get("specialist_id"))
        if not skills_match(sp, a):
            return jsonify({"error": "Specialist lacks required skills"}), 400
        checks = check_suitability(sp, a)
        if not all(c["passed"] for c in checks):
            return jsonify({"error": "Specialist not suitable", "checks": checks}), 400
        try:
            res = Reservation(assignment_id=aid, specialist_id=sp.id, status="confirmed",
                              start_date=a.start_date, end_date=a.end_date)
            db.session.add(res)
            sp.availability = "assigned"
            a.status = "filled"
            log_audit("specialist_reservation", "reservation", res.id,
                      f"{sp.user.full_name} reserved for '{a.title}'")
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            return jsonify({"error": f"Reservation failed: {e}"}), 500
        return jsonify(reservation_dict(res))

    @app.post("/api/assignments/<int:aid>/replace")
    @require_roles("Project Manager", "Administrator")
    def replace(aid):
        a = AssignmentRequest.query.get_or_404(aid)
        data = request.json or {}
        old = Reservation.query.get_or_404(data.get("old_reservation_id"))
        new_sp = Specialist.query.get_or_404(data.get("new_specialist_id"))
        if old.assignment_id != aid:
            return jsonify({"error": "Reservation does not belong to assignment"}), 400
        if not skills_match(new_sp, a):
            return jsonify({"error": "New specialist lacks required skills"}), 400
        # check suitability first — BUT ignore the old reservation being replaced
        checks = check_suitability(new_sp, a)
        # Note: new_sp shouldn't have an overlapping reservation for this same assignment
        if not all(c["passed"] for c in checks):
            return jsonify({"error": "New specialist not suitable", "checks": checks}), 400
        try:
            old.status = "replaced"
            old_sp = Specialist.query.get(old.specialist_id)
            if old_sp:
                old_sp.availability = "available"
            new_res = Reservation(assignment_id=aid, specialist_id=new_sp.id,
                                  status="confirmed", start_date=a.start_date, end_date=a.end_date)
            db.session.add(new_res)
            new_sp.availability = "assigned"
            log_audit("replacement_request", "reservation", new_res.id,
                      f"Replaced {old_sp.user.full_name if old_sp else '?'} with {new_sp.user.full_name}")
            db.session.commit()
        except Exception as e:
            db.session.rollback()
            return jsonify({"error": f"Replacement failed: {e}"}), 500
        return jsonify(reservation_dict(new_res))

    # ---------- FIELD INSPECTIONS ----------
    @app.get("/api/inspections")
    @require_auth
    def list_inspections():
        q = Inspection.query
        if g.user.role == "Field Engineer":
            q = q.filter_by(engineer_id=g.user.id)
        return jsonify([inspection_dict(i) for i in q.order_by(Inspection.created_at.desc()).all()])

    @app.post("/api/inspections")
    @require_roles("Field Engineer", "Administrator")
    def create_inspection():
        data = request.json or {}
        iu = data.get("uuid")
        if not iu:
            return jsonify({"error": "uuid required"}), 400
        existing = Inspection.query.filter_by(uuid=iu).first()
        revision = data.get("revision", 1)
        if existing:
            if existing.revision == revision:
                return jsonify({"status": "duplicate", "id": existing.id,
                                "message": "Duplicate submission ignored"})
            conflict = ConflictCase(
                inspection_uuid=iu, existing_id=existing.id,
                incoming_data=json.dumps(data),
            )
            db.session.add(conflict)
            db.session.commit()
            log_audit("sync_conflict", "inspection", existing.id, f"Conflict for uuid {iu}")
            db.session.commit()
            return jsonify({"status": "conflict", "conflict_id": conflict.id,
                            "message": "Conflicting revision detected"})
        ins = Inspection(
            uuid=iu, project_id=data.get("project_id"),
            engineer_id=g.user.id,
            resource_version_id=data.get("resource_version_id"),
            observations=data.get("observations", ""),
            findings=data.get("findings", ""),
            signature_data=data.get("signature_data", ""),
            revision=revision, status="submitted",
            synced_at=datetime.utcnow(),
        )
        db.session.add(ins); db.session.commit()
        log_audit("inspection_creation", "inspection", ins.id, f"uuid {iu}")
        db.session.commit()
        return jsonify({"status": "created", "id": ins.id, **inspection_dict(ins)}), 201

    # ---------- CONFLICTS / SYNC ----------
    @app.get("/api/conflicts")
    @require_auth
    def list_conflicts():
        return jsonify([conflict_dict(c) for c in ConflictCase.query.order_by(ConflictCase.created_at.desc()).all()])

    @app.post("/api/conflicts/<int:cid>/resolve")
    @require_roles("Administrator", "Project Manager")
    def resolve_conflict(cid):
        c = ConflictCase.query.get_or_404(cid)
        data = request.json or {}
        c.status = "resolved"
        c.resolution = data.get("resolution", "manual resolution")
        log_audit("conflict_resolution", "conflict", c.id, c.resolution)
        db.session.commit()
        return jsonify({"ok": True})

    # ---------- USERS / ADMIN ----------
    @app.get("/api/users")
    @require_roles("Administrator")
    def list_users():
        return jsonify([user_dict(u) for u in User.query.order_by(User.id).all()])

    @app.post("/api/users")
    @require_roles("Administrator")
    def create_user():
        data = request.json or {}
        if not data.get("username") or not data.get("password") or not data.get("role"):
            return jsonify({"error": "username, password, role required"}), 400
        if User.query.filter_by(username=data["username"]).first():
            return jsonify({"error": "Username exists"}), 400
        u = User(username=data["username"], password=data["password"],
                 full_name=data.get("full_name", data["username"]),
                 email=data.get("email", ""), role=data["role"],
                 client_id=data.get("client_id"))
        db.session.add(u); db.session.commit()
        log_audit("user_creation", "user", u.id, u.username)
        db.session.commit()
        return jsonify(user_dict(u)), 201

    # ---------- AUDIT ----------
    @app.get("/api/audit")
    @require_roles("Administrator", "Auditor", "Management")
    def list_audit():
        logs = AuditLog.query.order_by(AuditLog.timestamp.desc()).limit(300).all()
        return jsonify([audit_dict(a) for a in logs])

    # ---------- REPORTS ----------
    @app.get("/api/reports/stats")
    @require_roles("Administrator", "Management", "Auditor")
    def reports_stats():
        return jsonify({
            "total_resources": KnowledgeResource.query.count(),
            "published_resources": KnowledgeResource.query.filter_by(status="published").count(),
            "pending_reviews": ResourceVersion.query.filter_by(status="in_review").count(),
            "active_specialists": Specialist.query.filter_by(availability="available").count(),
            "total_specialists": Specialist.query.count(),
            "active_assignments": AssignmentRequest.query.filter_by(status="open").count(),
            "completed_inspections": Inspection.query.count(),
            "pending_synchronisations": ConflictCase.query.filter_by(status="open").count(),
            "total_users": User.query.count(),
            "resources_by_status": {
                s: KnowledgeResource.query.filter_by(status=s).count()
                for s in ("draft", "in_review", "approved", "published", "rejected")
            },
            "inspections_by_engineer": [
                {"engineer": i.engineer.full_name if i.engineer else "?",
                 "count": Inspection.query.filter_by(engineer_id=i.engineer_id).count()}
                for i in Inspection.query.with_entities(Inspection.engineer_id).distinct().all()
            ] if False else [],
        })