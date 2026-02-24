# Felicity Event Management System

MERN-based event platform covering participant workflows, organizer event operations, and admin governance.

## 1. Libraries, Frameworks, and Modules Used (with Justification)

### Backend
- `express`: HTTP server and routing for all API endpoints.
- `mongoose`: schema models, validation, indexes, and MongoDB query abstraction.
- `jsonwebtoken`: JWT auth for protected routes and RBAC.
- `bcryptjs` / `bcrypt`: secure password hashing and password-reset handling.
- `nodemailer`: transactional email delivery (tickets, purchase confirmations).
- `cors`: controlled origin allow-list for frontend/backend communication.
- `dotenv`: environment-variable based config for secrets and deploy settings.
- `mongodb-memory-server`: local fallback DB when Atlas URI is unavailable during development.
- `multer`: upload handling support (used where file-based workflows are needed).

### Frontend
- `react`: component-based UI rendering and state management.
- `react-router-dom`: navigation + protected routing by role.
- `axios`: API client with auth-token headers and centralized request flow.
- `react-scripts`: build and development toolchain for the React app.
- Plain CSS stylesheets: chosen to keep dependency footprint low and permit full custom UI control without external UI framework constraints.

## 2. Advanced Features Implemented (Tier A, B, C)

### Tier A Feature 1: Hackathon Team Registration
#### Why this feature was selected
- It covers complex workflow logic (team lifecycle, invite acceptance, completion criteria, automatic ticketing).

#### Design and implementation approach
- Team leader creates team with size constraints from event config.
- Members join by invite code/link or pending invitation acceptance.
- Registration is completed only after team reaches required accepted size.
- On completion, tickets are generated for all accepted members.

#### Technical decisions
- Team states modeled as `FORMING -> COMPLETE -> REGISTERED`.
- Membership states modeled as `PENDING/ACCEPTED/REJECTED`.
- Team chat is unlocked only after team formation.

### Tier A Feature 2: Merchandise Payment Approval Workflow
#### Why this feature was selected
- It demonstrates stateful business logic and organizer approval control.

#### Design and implementation approach
- Participant places order with payment proof; order starts in `PENDING_APPROVAL`.
- Organizer reviews proof from organizer event orders table.
- On approval: order becomes `SUCCESSFUL`, stock is decremented, QR ticket is generated, registration record is created, and confirmation email is attempted.
- On rejection: status becomes `REJECTED`; no QR is generated.

#### Technical decisions
- Strict transition checks in backend prevent invalid status jumps.
- QR/ticket generation is server-side only during approval.
- Purchase history and participation history are aligned via ticket + registration records.

### Tier B Feature 1: Organizer Password Reset Workflow
#### Why this feature was selected
- It adds admin-governed account recovery with audit trail.

#### Design and implementation approach
- Organizer submits reset request with reason.
- Admin views pending requests and approves/rejects with comments.
- Organizer can track request history and outcomes.

#### Technical decisions
- Request model stores reason, status, processor identity, and admin response.
- Duplicate pending requests are blocked for cleaner admin workflow.

### Tier B Feature 2: Team Chat
#### Why this feature was selected
- It complements team registration and adds real-time collaboration.

#### Design and implementation approach
- Team members can message in a team-specific chat room after formation.
- Polling updates provide near real-time delivery and message history.
- Presence + typing indicators + new-message notifications are provided.
- Links and file attachments are supported.

#### Technical decisions
- Message persistence uses dedicated `TeamMessage` model.
- Presence/typing state stored on team with heartbeat windows.
- Notifications use browser Notification API when tab is backgrounded.

### Tier C Feature: Add to Calendar Integration
#### Why this feature was selected
- It provides practical user-facing integration with external tools.

#### Design and implementation approach
- Event detail and participant workflows expose:
  - downloadable `.ics`
  - Google Calendar deep link
  - Outlook Calendar deep link

#### Technical decisions
- Calendar utility centralizes URL and ICS generation.

## 3. Organizer Event Creation & Editing (Section 10.4)
- Flow implemented: **Create as Draft -> Define required fields -> Publish**.
- `DRAFT`: free edits allowed, including type/forms/merchandise definitions.
- `PUBLISHED`: only description updates, deadline extension, limit increase, and close action.
- `ONGOING` / `COMPLETED`: no content edits; only allowed status transitions.
- Custom form fields lock after first registration for normal events.

## 4. Preferences Influence Ordering and Recommendations
- Participant interests and followed organizers are used in backend scoring.
- Event ordering prioritizes higher preference score.
- Dedicated personalized recommendations are returned with event list response.

## 5. Setup and Installation

### Prerequisites
- Node.js 18+
- npm 9+
- MongoDB Atlas URI (recommended)

### Install dependencies
```bash
npm --prefix backend install
npm --prefix frontend install
```

### Configure environment
Create/update:
- `backend/.env`
- `frontend/.env.local`

Example backend environment:
```env
PORT=5000
MONGO_URI=<mongodb_atlas_uri>
JWT_SECRET=<jwt_secret>
ADMIN_EMAIL=<admin_email>
ADMIN_PASSWORD=<admin_password>
CORS_ORIGINS=http://localhost:3000
IIIT_EMAIL_DOMAINS=iiit.ac.in,students.iiit.ac.in

# Email (required for real SMTP delivery)
EMAIL_SERVICE=gmail
EMAIL_USER=<gmail_or_smtp_user>
EMAIL_PASS=<gmail_app_password_or_smtp_password>
EMAIL_FROM=<sender_email>

# OR custom SMTP
# EMAIL_HOST=smtp.provider.com
# EMAIL_PORT=587
# EMAIL_SECURE=false
# EMAIL_DISABLED=false
```

Example frontend environment:
```env
REACT_APP_API_URL=http://localhost:5000
```

### Run locally
Backend:
```bash
npm --prefix backend run dev
```

Frontend:
```bash
npm --prefix frontend run start
```

## 6. Deployment
- Frontend URL: `https://dass-assignment1-mu.vercel.app`
- Backend API URL: `https://dass-assignment1-syde.onrender.com`

## 7. Additional Technical Notes
- RBAC is enforced for participant, organizer, and admin routes.
- Organizer/admin accounts are backend-managed (no public organizer signup).
- Email logging includes explicit attempt/success/failure lines for Render logs.
