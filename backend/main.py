import os
from datetime import date, datetime, timedelta
from flask import Flask, jsonify
from flask_cors import CORS

from models import (db, User, KnowledgeResource, ResourceVersion, Contribution,
                    Specialist, Certification, ProjectMembership, AssignmentRequest,
                    Reservation, Inspection, AuditLog, ROLES)
from services import create_version, log_audit
from routes import register_routes

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
os.makedirs(INSTANCE_DIR, exist_ok=True)

app = Flask(__name__, instance_path=INSTANCE_DIR)
app.config["SQLALCHEMY_DATABASE_URI"] = f"sqlite:///{os.path.join(INSTANCE_DIR, 'asterion.db')}"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["SECRET_KEY"] = "asterion-nexus-dev-key"

db.init_app(app)
CORS(app, supports_credentials=True)
register_routes(app)


def seed():
    """Create demo data only if DB is empty. Never resets existing data."""
    if User.query.count() > 0:
        print("[seed] Existing data found – skipping seed.")
        return
    print("[seed] Empty DB – creating demo data...")

    demo_users = [
        ("admin",      "admin123",      "Alex Morgan",      "Administrator",       "admin@asterion.nexus"),
        ("manager",    "manager123",    "Priya Sharma",     "Project Manager",     "priya@asterion.nexus"),
        ("steward",    "steward123",    "Daniel Okafor",    "Knowledge Steward",   "daniel@asterion.nexus"),
        ("reviewer",   "reviewer123",   "Sofia Lindqvist",  "Independent Reviewer","sofia@asterion.nexus"),
        ("employee",   "employee123",   "Tom Baker",        "Employee",            "tom@asterion.nexus"),
        ("specialist", "specialist123", "Rahul Verma",      "Specialist",          "rahul@asterion.nexus"),
        ("field",      "field123",      "Grace Owens",      "Field Engineer",      "grace@asterion.nexus"),
        ("auditor",    "auditor123",    "Mark Chen",        "Auditor",             "mark@asterion.nexus"),
        ("management", "management123", "Helen Marshall",   "Management",          "helen@asterion.nexus"),
        ("client",     "client123",     "James Cooper",     "Client Representative","james@client.com"),
        ("partner",    "partner123",    "Aisha Bello",      "Partner Engineer",    "aisha@partner.com"),
    ]
    users = {}
    for uname, pw, fn, role, email in demo_users:
        u = User(username=uname, password=pw, full_name=fn, role=role, email=email,
                 client_id=1 if role == "Client Representative" else None)
        db.session.add(u)
        users[uname] = u
    db.session.flush()

    # Specialist profiles
    sp_rahul = Specialist(
        user_id=users["specialist"].id, specialty="Structural Engineering",
        skills="structural,concrete,seismic,inspection", experience_years=8,
        availability="available", client_accepted=True,
    )
    # second specialist using a new user
    sp2_user = User(username="specialist2", password="specialist123",
                    full_name="Nora Kim", role="Specialist", email="nora@asterion.nexus")
    db.session.add(sp2_user); db.session.flush()
    sp_nora = Specialist(
        user_id=sp2_user.id, specialty="Electrical Systems",
        skills="electrical,wiring,commissioning,safety", experience_years=5,
        availability="available", client_accepted=False,
    )
    db.session.add_all([sp_rahul, sp_nora]); db.session.flush()

    # Certifications
    db.session.add_all([
        Certification(specialist_id=sp_rahul.id, name="Chartered Structural Engineer",
                      expiry_date=date.today() + timedelta(days=800)),
        Certification(specialist_id=sp_nora.id, name="IET Electrical Competency",
                      expiry_date=date.today() + timedelta(days=45)),  # expiring soon
    ])
    # Project memberships
    db.session.add_all([
        ProjectMembership(specialist_id=sp_rahul.id, project_id=1),
        ProjectMembership(specialist_id=sp_nora.id, project_id=1),
    ])

    # Sample resource
    r = KnowledgeResource(
        title="Concrete Pour Inspection Protocol",
        description="Standard procedure for inspecting concrete pours on structural works.",
        category="Structural", owner_id=users["employee"].id,
        client_id=1, project_id=1, status="draft",
    )
    db.session.add(r); db.session.flush()
    v = create_version(r, "<h1>Concrete Pour Inspection Protocol</h1><p>Check slump test, "
                           "verify rebar placement, confirm formwork integrity, record ambient "
                           "temperature. Reject if slump exceeds specification.</p>",
                       {"client_scope": "Client-1", "site_scope": "Site-A",
                        "equipment_scope": "N/A", "language_scope": "en"},
                       user_id=users["employee"].id)
    db.session.add(Contribution(resource_id=r.id, user_id=users["employee"].id, role="owner"))

    # A published resource for realism
    r2 = KnowledgeResource(
        title="Electrical Isolation Safety Guideline",
        description="Lock-out / tag-out procedures for high voltage systems.",
        category="Electrical", owner_id=users["employee"].id,
        client_id=1, project_id=1, status="published",
    )
    db.session.add(r2); db.session.flush()
    v2 = create_version(r2, "<h1>Electrical Isolation</h1><p>Follow LOTO procedure. "
                            "Verify zero energy state before work.</p>",
                        {"client_scope": "Client-1", "site_scope": "Site-A",
                         "equipment_scope": "HV-01", "language_scope": "en"},
                        user_id=users["employee"].id)
    v2.status = "published"; v2.published_at = datetime.utcnow()
    v2.published_by = users["steward"].id
    db.session.add(Contribution(resource_id=r2.id, user_id=users["employee"].id, role="owner"))

    # Sample assignment
    a = AssignmentRequest(
        title="Site A – Structural Inspection Lead",
        project_id=1, client_id=1,
        required_skills="structural,concrete",
        start_date=date.today() + timedelta(days=5),
        end_date=date.today() + timedelta(days=60),
        status="open", created_by=users["manager"].id,
    )
    db.session.add(a)

    log_audit("seed", "system", None, "Demo data initialised")
    db.session.commit()
    print("[seed] Demo data created successfully.")


with app.app_context():
    db.create_all()
    seed()


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "service": "Asterion Nexus"})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)