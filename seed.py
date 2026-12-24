"""Idempotent seed script for CallPulse PostgreSQL database.

Populates 25 realistic Kerala/India leads across all 4 pipelines
(Webinar, Seminar, Meta Ads, College Data) with rich call logs.

Usage:
    python seed.py
"""

from datetime import datetime, timedelta, timezone

from app.database import SessionLocal
from app.models import CallLog, Lead, User, init_db
from app.utils.phone import normalize_indian_phone
from app.utils.security import hash_password

SEED_USERS: list[dict] = [
    {
        "name": "Praveen MP",
        "email": "admin@callpulse.demo",
        "password": "admin123",
        "role": "admin",
        "availability": "available",
    },
    {
        "name": "Ananya Menon",
        "email": "ananya@callpulse.demo",
        "password": "rep123",
        "role": "rep",
        "availability": "available",
    },
    {
        "name": "Sneha Raj",
        "email": "sneha@callpulse.demo",
        "password": "rep123",
        "role": "rep",
        "availability": "available",
    },
    {
        "name": "Karthik Varma",
        "email": "karthik@callpulse.demo",
        "password": "rep123",
        "role": "rep",
        "availability": "available",
    },
]

SEED_LEADS: list[dict] = [
    # --- Webinar (7 leads) ---
    {
        "phone_number": "9847011201",
        "name": "Arjun Nair",
        "location": "Kochi, Kerala",
        "father_name": "Ramesh Nair",
        "mother_name": "Meera Nair",
        "pipeline": "Webinar",
        "pipeline_notes": "Attended Full-Stack Python Webinar; asked about weekend batch timings.",
        "assigned_rep": "Ananya Menon",
        "status": "Interested",
        "calls": [
            ("incoming", "Ananya Menon", 245, "completed", "Asked about syllabus, placement support, and EMI options.", 1),
            ("outgoing", "Ananya Menon", 180, "completed", "Shared brochure over WhatsApp and confirmed demo session slot.", 4),
            ("outgoing", "Karthik Varma", 0, "missed", "Follow-up call went unanswered; left WhatsApp reminder.", 7),
        ],
    },
    {
        "phone_number": "+91 98950 22302",
        "name": "Divya Krishnan",
        "location": "Thiruvananthapuram, Kerala",
        "father_name": "Krishnan Kutty",
        "mother_name": "Latha Krishnan",
        "pipeline": "Webinar",
        "pipeline_notes": "Completed AI & Data Science live webinar; downloaded career roadmap PDF.",
        "assigned_rep": "Rohit Pillai",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Rohit Pillai", 312, "completed", "Discussed transition from civil engineering to data analytics.", 2),
            ("incoming", "Rohit Pillai", 130, "completed", "Called back to verify scholarship eligibility criteria.", 6),
        ],
    },
    {
        "phone_number": "09447033403",
        "name": "Muhammed Rishal",
        "location": "Kozhikode, Kerala",
        "father_name": "Abdul Majeed",
        "mother_name": "Fathima Beevi",
        "pipeline": "Webinar",
        "pipeline_notes": "Joined Cloud & DevOps webinar from Calicut; active in Q&A chat.",
        "assigned_rep": "Sneha Raj",
        "status": "Enrolled",
        "calls": [
            ("outgoing", "Sneha Raj", 420, "completed", "Finalized enrollment and completed seat booking fee payment.", 1),
            ("incoming", "Sneha Raj", 195, "completed", "Parents asked about hostel tie-ups near Infopark Kochi.", 5),
            ("outgoing", "Sneha Raj", 260, "completed", "Walked through AWS + Docker capstone project structure.", 10),
        ],
    },
    {
        "phone_number": "91-97450-44504",
        "name": "Neha Thomas",
        "location": "Kottayam, Kerala",
        "father_name": "Thomas Mathew",
        "mother_name": "Mary Thomas",
        "pipeline": "Webinar",
        "pipeline_notes": "Attended UI/UX Product Design webinar; shared Behance portfolio.",
        "assigned_rep": "Ananya Menon",
        "status": "Interested",
        "calls": [
            ("outgoing", "Ananya Menon", 275, "completed", "Reviewed her portfolio and recommended the mentorship track.", 3),
        ],
    },
    {
        "phone_number": "9633055605",
        "name": "Akhil Sankar",
        "location": "Thrissur, Kerala",
        "father_name": "Sankar Narayanan",
        "mother_name": "Geetha Sankar",
        "pipeline": "Webinar",
        "pipeline_notes": "Watched webinar replay; requested recording link for React module.",
        "assigned_rep": "Karthik Varma",
        "status": "New",
        "calls": [
            ("outgoing", "Karthik Varma", 90, "completed", "Brief intro call; requested callback after semester exams.", 8),
        ],
    },
    {
        "phone_number": "9562066706",
        "name": "Sreelakshmi Mohan",
        "location": "Alappuzha, Kerala",
        "father_name": "Mohan Das",
        "mother_name": "Savithri Mohan",
        "pipeline": "Webinar",
        "pipeline_notes": "High engagement score (92%) in Cybersecurity Fundamentals webinar.",
        "assigned_rep": "Rohit Pillai",
        "status": "Follow-up",
        "calls": [
            ("incoming", "Rohit Pillai", 210, "completed", "Asked about CEH lab access and internship duration.", 2),
            ("outgoing", "Rohit Pillai", 160, "completed", "Sent fee breakup for 6-month hybrid program.", 9),
        ],
    },
    {
        "phone_number": "9496077807",
        "name": "Joel George",
        "location": "Ernakulam, Kerala",
        "father_name": "George Varghese",
        "mother_name": "Elsy George",
        "pipeline": "Webinar",
        "pipeline_notes": "Referred by cousin; attended Backend Systems webinar.",
        "assigned_rep": "Sneha Raj",
        "status": "Interested",
        "calls": [
            ("incoming", "Sneha Raj", 155, "completed", "Checked if weekend offline doubt-clearing sessions are available.", 3),
        ],
    },
    # --- Seminar (6 leads) ---
    {
        "phone_number": "9846011908",
        "name": "Adithya Menon",
        "location": "Palakkad, Kerala",
        "father_name": "Sudhakaran Menon",
        "mother_name": "Indira Menon",
        "pipeline": "Seminar",
        "pipeline_notes": "Met at Palakkad Career Conclave booth; interested in Data Engineering.",
        "assigned_rep": "Karthik Varma",
        "status": "Interested",
        "calls": [
            ("outgoing", "Karthik Varma", 300, "completed", "Followed up on seminar conversation; invited to Kochi campus tour.", 2),
            ("incoming", "Karthik Varma", 115, "completed", "Confirmed Saturday campus visit with father.", 5),
        ],
    },
    {
        "phone_number": "9995022109",
        "name": "Fathima Shereen",
        "location": "Malappuram, Kerala",
        "father_name": "Haneefa P",
        "mother_name": "Rukhiya Haneefa",
        "pipeline": "Seminar",
        "pipeline_notes": "Attended Women in Tech seminar at Kozhikode Cyberpark.",
        "assigned_rep": "Ananya Menon",
        "status": "Enrolled",
        "calls": [
            ("outgoing", "Ananya Menon", 385, "completed", "Completed onboarding call and issued LMS credentials.", 1),
            ("outgoing", "Ananya Menon", 240, "completed", "Discussed scholarship discount approved after seminar quiz.", 6),
        ],
    },
    {
        "phone_number": "9747033210",
        "name": "Vishnu Prasad",
        "location": "Kollam, Kerala",
        "father_name": "Prasad Kumar",
        "mother_name": "Usha Prasad",
        "pipeline": "Seminar",
        "pipeline_notes": "Collected brochure at Kollam Tech Summit; prefers Malayalam + English sessions.",
        "assigned_rep": "Rohit Pillai",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Rohit Pillai", 205, "completed", "Explained placement track and mock interview cadence.", 4),
            ("outgoing", "Rohit Pillai", 0, "missed", "Tried reaching in the evening; will retry tomorrow morning.", 11),
        ],
    },
    {
        "phone_number": "9446044311",
        "name": "Aswathy Ramesh",
        "location": "Kannur, Kerala",
        "father_name": "Ramesh Babu",
        "mother_name": "Mini Ramesh",
        "pipeline": "Seminar",
        "pipeline_notes": "Spoke with mentor panel at Kannur Engineering Expo.",
        "assigned_rep": "Sneha Raj",
        "status": "Interested",
        "calls": [
            ("incoming", "Sneha Raj", 175, "completed", "Asked for alumni contact working in Bengaluru startups.", 3),
        ],
    },
    {
        "phone_number": "9895155412",
        "name": "Gokul Nath",
        "location": "Pathanamthitta, Kerala",
        "father_name": "Gopinathan Nair",
        "mother_name": "Radha Gopinath",
        "pipeline": "Seminar",
        "pipeline_notes": "Signed up at seminar registration desk for Python + FastAPI track.",
        "assigned_rep": "Karthik Varma",
        "status": "New",
        "calls": [
            ("outgoing", "Karthik Varma", 140, "completed", "Initial qualification call; comparing with two other institutes.", 7),
        ],
    },
    {
        "phone_number": "9605066513",
        "name": "Meghna Suresh",
        "location": "Idukki, Kerala",
        "father_name": "Suresh Kumar",
        "mother_name": "Beena Suresh",
        "pipeline": "Seminar",
        "pipeline_notes": "Visited seminar stall with parents; requested online-first hybrid mode.",
        "assigned_rep": "Ananya Menon",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Ananya Menon", 290, "completed", "Spoke with father regarding hostel vs remote live classes.", 2),
        ],
    },
    # --- Meta Ads (6 leads) ---
    {
        "phone_number": "9037011614",
        "name": "Rohan Mathew",
        "location": "Kochi, Kerala",
        "father_name": "Mathew Joseph",
        "mother_name": "Tessy Mathew",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Instagram lead form: '90-Day Placement Bootcamp'. Clicked evening retargeting ad.",
        "assigned_rep": "Rohit Pillai",
        "status": "Interested",
        "calls": [
            ("incoming", "Rohit Pillai", 220, "completed", "Inquired about next batch start date and refund policy.", 1),
            ("outgoing", "Rohit Pillai", 190, "completed", "Shared placement report PDF and booked counselor call.", 3),
        ],
    },
    {
        "phone_number": "8086022715",
        "name": "Anjali Vijay",
        "location": "Bengaluru, Karnataka",
        "father_name": "Vijay Kumar",
        "mother_name": "Sujatha Vijay",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Facebook carousel ad lead; currently working in BPO, targeting QA Automation.",
        "assigned_rep": "Sneha Raj",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Sneha Raj", 250, "completed", "Evaluated current background; recommended Selenium + API testing.", 2),
            ("outgoing", "Sneha Raj", 120, "completed", "Follow-up after salary credit date confirmation.", 12),
        ],
    },
    {
        "phone_number": "7907033816",
        "name": "Salman Faris",
        "location": "Kozhikode, Kerala",
        "father_name": "Ibrahim Kutty",
        "mother_name": "Zainaba Ibrahim",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Meta lead form from Reels ad on Digital Marketing & Performance Ads.",
        "assigned_rep": "Karthik Varma",
        "status": "New",
        "calls": [
            ("outgoing", "Karthik Varma", 0, "missed", "Phone switched off during morning dial; queued for retry.", 1),
        ],
    },
    {
        "phone_number": "8547044917",
        "name": "Keerthana Raj",
        "location": "Thiruvananthapuram, Kerala",
        "father_name": "Rajendran S",
        "mother_name": "Sobha Rajendran",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Clicked 'Data Analytics with Power BI' ad; requested syllabus PDF.",
        "assigned_rep": "Ananya Menon",
        "status": "Interested",
        "calls": [
            ("outgoing", "Ananya Menon", 230, "completed", "Walked through SQL, Power BI, and capstone dashboard projects.", 4),
            ("incoming", "Ananya Menon", 105, "completed", "Confirmed interest in morning batch starting next Monday.", 6),
        ],
    },
    {
        "phone_number": "9400055018",
        "name": "Abhinav K",
        "location": "Coimbatore, Tamil Nadu",
        "father_name": "Krishnamoorthy",
        "mother_name": "Vasanthi K",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Submitted Facebook ad form looking for weekend MERN Stack classes.",
        "assigned_rep": "Rohit Pillai",
        "status": "Not Interested",
        "calls": [
            ("outgoing", "Rohit Pillai", 135, "completed", "Preferring full-time in-person course in Chennai instead.", 14),
        ],
    },
    {
        "phone_number": "7558066119",
        "name": "Sana Nasrin",
        "location": "Kasaragod, Kerala",
        "father_name": "Nazarudeen",
        "mother_name": "Shameema N",
        "pipeline": "Meta Ads",
        "pipeline_notes": "Instagram Story ad lead; final-year BCA student looking for internship.",
        "assigned_rep": "Sneha Raj",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Sneha Raj", 195, "completed", "Explained credit-bearing final-year internship certificate.", 5),
        ],
    },
    # --- College Data (6 leads) ---
    {
        "phone_number": "9495011220",
        "name": "Nikhil Varghese",
        "location": "Kottayam, Kerala",
        "father_name": "Varghese John",
        "mother_name": "Molly Varghese",
        "pipeline": "College Data",
        "pipeline_notes": "Final-year B.Tech CSE, Saintgits College of Engineering; campus placement list.",
        "assigned_rep": "Karthik Varma",
        "status": "Interested",
        "calls": [
            ("outgoing", "Karthik Varma", 215, "completed", "Interested in Python backend + system design bootcamp before placements.", 2),
            ("incoming", "Karthik Varma", 145, "completed", "Asked about group discount for 4 friends from same department.", 4),
        ],
    },
    {
        "phone_number": "9744022321",
        "name": "Parvathy Nair",
        "location": "Ernakulam, Kerala",
        "father_name": "Sreekumar Nair",
        "mother_name": "Deepa Sreekumar",
        "pipeline": "College Data",
        "pipeline_notes": "B.Tech ECE, Rajagiri School of Engineering & Technology; opted in at placement cell.",
        "assigned_rep": "Ananya Menon",
        "status": "Enrolled",
        "calls": [
            ("outgoing", "Ananya Menon", 360, "completed", "Enrolled in Full-Stack cohort; orientation scheduled Friday.", 1),
            ("outgoing", "Ananya Menon", 200, "completed", "Reviewed GitHub fundamentals prerequisite checklist.", 7),
        ],
    },
    {
        "phone_number": "9847133422",
        "name": "Jithin Das",
        "location": "Thrissur, Kerala",
        "father_name": "Dasappan K",
        "mother_name": "Lakshmi Das",
        "pipeline": "College Data",
        "pipeline_notes": "B.Tech IT, Government Engineering College Thrissur; semester 8 project enquiry.",
        "assigned_rep": "Rohit Pillai",
        "status": "Follow-up",
        "calls": [
            ("outgoing", "Rohit Pillai", 165, "completed", "Shared project-integrated training syllabus for final semester.", 6),
        ],
    },
    {
        "phone_number": "9645044523",
        "name": "Athira Chandran",
        "location": "Thiruvananthapuram, Kerala",
        "father_name": "Chandran Pillai",
        "mother_name": "Bindu Chandran",
        "pipeline": "College Data",
        "pipeline_notes": "MCA batch, CET Trivandrum; attended department briefing.",
        "assigned_rep": "Sneha Raj",
        "status": "Interested",
        "calls": [
            ("incoming", "Sneha Raj", 280, "completed", "Discussed FastAPI + PostgreSQL capstone alignment with university viva.", 3),
            ("outgoing", "Sneha Raj", 150, "completed", "Sent registration link and installment plan.", 8),
        ],
    },
    {
        "phone_number": "9946055624",
        "name": "Basil Paul",
        "location": "Wayanad, Kerala",
        "father_name": "Paulose K",
        "mother_name": "Annamma Paul",
        "pipeline": "College Data",
        "pipeline_notes": "B.Sc Computer Science, NSS College; looking for skill add-on course.",
        "assigned_rep": "Karthik Varma",
        "status": "New",
        "calls": [
            ("outgoing", "Karthik Varma", 0, "missed", "No answer; sent introductory WhatsApp message.", 9),
        ],
    },
    {
        "phone_number": "8281066725",
        "name": "Harsha Govind",
        "location": "Chennai, Tamil Nadu",
        "father_name": "Govindan N",
        "mother_name": "Rema Govindan",
        "pipeline": "College Data",
        "pipeline_notes": "SRM University graduate originally from Palakkad; seeking immediate job-ready cohort.",
        "assigned_rep": "Ananya Menon",
        "status": "Follow-up",
        "calls": [
            ("incoming", "Ananya Menon", 265, "completed", "Asked about average placement CTC and partner companies in Kochi/Chennai.", 2),
            ("outgoing", "Ananya Menon", 170, "completed", "Shared alumni testimonials and scheduled mock aptitude test.", 5),
        ],
    },
]


def seed_database() -> None:
    """Create tables (if missing) and seed leads and call logs idempotently."""
    init_db()
    now = datetime.now(timezone.utc)
    users_created = 0
    leads_created = 0
    calls_created = 0

    with SessionLocal() as db:
        for user_entry in SEED_USERS:
            existing_user = db.query(User).filter(User.email == user_entry["email"]).first()
            if existing_user is not None:
                continue
            db.add(
                User(
                    name=user_entry["name"],
                    email=user_entry["email"],
                    password_hash=hash_password(user_entry["password"]),
                    role=user_entry["role"],
                    availability=user_entry["availability"],
                )
            )
            users_created += 1
        db.commit()

    with SessionLocal() as db:
        for idx, entry in enumerate(SEED_LEADS):
            normalized_phone = normalize_indian_phone(entry["phone_number"])
            existing = db.query(Lead).filter(Lead.phone_number == normalized_phone).first()
            if existing is not None:
                continue

            lead = Lead(
                phone_number=normalized_phone,
                name=entry["name"],
                location=entry["location"],
                father_name=entry["father_name"],
                mother_name=entry["mother_name"],
                pipeline=entry["pipeline"],
                pipeline_notes=entry["pipeline_notes"],
                assigned_rep=entry["assigned_rep"],
                status=entry["status"],
                created_at=now - timedelta(days=20 - (idx % 15), hours=idx % 12),
            )
            db.add(lead)
            db.flush()  # Populate lead.id before attaching call logs
            leads_created += 1

            for call_idx, (direction, handled_by, duration_sec, status, summary, days_ago) in enumerate(
                entry["calls"]
            ):
                call_log = CallLog(
                    lead_id=lead.id,
                    direction=direction,
                    handled_by=handled_by,
                    duration_sec=duration_sec,
                    status=status,
                    summary=summary,
                    called_at=now - timedelta(days=days_ago, hours=(idx + call_idx) % 10, minutes=(call_idx * 17) % 60),
                )
                db.add(call_log)
                calls_created += 1

        db.commit()

    print(
        f"Seed complete: {users_created} users added, "
        f"{leads_created} leads added, {calls_created} call logs added."
    )


if __name__ == "__main__":
    seed_database()
