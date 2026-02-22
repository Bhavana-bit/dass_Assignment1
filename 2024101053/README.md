# Felicity Event Management System

MERN-based platform for participant registrations, organizer event management, and admin governance for Felicity events.

## Tech Stack and Libraries (with Justification)

### Backend
- `express`: REST API server and routing.
- `mongoose`: schema-based MongoDB data modeling and query handling.
- `jsonwebtoken`: role-based protected API authentication via JWT.
- `bcryptjs` / `bcrypt`: password hashing for secure credential storage.
- `multer`: file-upload handling support (used for proof/file workflows).
- `nodemailer`: ticket and confirmation email dispatch.
- `cors`: controlled frontend-backend cross-origin access.
- `dotenv`: environment-based configuration for secrets and deployment.
- `mongodb-memory-server`: local fallback DB for development when Atlas URI is unavailable.

### Frontend
- `react`: component-based UI and state-driven rendering.
- `react-router-dom`: role-based route protection and dashboard navigation.
- `axios`: API communication with auth interceptor and token injection.
- `react-scripts`: build/dev toolchain.

## Advanced Features Implemented (Task 13)

### Tier A (2 selected)
1. **Hackathon Team Registration**
- Team leader creates team with team size.
- Invite via unique invite code and invite tracking states.
- Team registration completes only when required members accept.
- Automatic ticket generation + email for all accepted members after completion.
- Team dashboard includes invitations, members, statuses, and issued ticket IDs.

2. **Merchandise Payment Approval Workflow**
- Participant places order with mandatory payment proof upload.
- Order enters `PENDING_APPROVAL` state.
- Organizer can view order list with proof, status, and approve/reject actions.
- QR ticket generation, stock decrement, revenue update, and confirmation email happen only on approval.
- Pending/rejected orders do not generate QR tickets.

### Tier B (2 selected)
1. **Organizer Password Reset Workflow**
- Organizer submits reset request with reason.
- Admin dashboard shows reset requests with organizer/club, date, reason, status, and history.
- Admin can approve/reject with comments.
- Approval auto-generates new password and marks processed metadata.
- Organizer can track own request history (Pending/Approved/Rejected + admin comment).

2. **Team Chat** (depends on Tier A Feature 1)
- Team members get per-team chat room after team formation.
- Polling-based real-time message updates.
- Message history and online presence indicators.
- Typing indicators.
- Link/file sharing through attachment URL field.
- New messages appear automatically while chat panel is open.

### Tier C (1 selected)
1. **Add to Calendar Integration**
- Downloadable `.ics` generation for event import.
- Direct Google Calendar link generation.
- Direct Outlook Calendar deeplink generation.
- Available from event details and participant upcoming-events records.

## Setup and Installation

### Prerequisites
- Node.js 18+
- npm 9+
- MongoDB Atlas URI (recommended)

### 1) Install dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2) Configure environment
Create/update:
- `backend/.env`
- `frontend/.env.local`

Recommended backend vars:
```env
PORT=5000
MONGO_URI=<your_mongodb_atlas_uri>
JWT_SECRET=<your_secret>
ADMIN_EMAIL=<admin_email>
ADMIN_PASSWORD=<admin_password>
CORS_ORIGINS=http://localhost:3000
IIIT_EMAIL_DOMAINS=iiit.ac.in,students.iiit.ac.in
```

Frontend (if backend hosted elsewhere):
```env
REACT_APP_API_URL=<backend_base_url>
```

### 3) Run locally
Backend:
```bash
npm --prefix backend run dev
```

Frontend:
```bash
npm --prefix frontend run start
```

### 4) Production build
```bash
npm --prefix frontend run build
```

## Notes
- Organizer/Admin credentials are backend-provisioned (no organizer self-signup).
- Passwords are hashed using bcrypt and protected APIs use JWT.
- If `MONGO_URI` is unavailable locally, backend can fall back to in-memory MongoDB for development.
