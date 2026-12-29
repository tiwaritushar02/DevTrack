# DevTrack

**Track issues. Collaborate better.**

DevTrack is a full-stack, role-based project and issue management application for software development teams. It brings employee onboarding, project management, bug tracking, team collaboration, and progress monitoring into a single workspace.

[Live Application](https://dev-track-swart.vercel.app/) · [Backend API](https://devtrack-backend-rzad.onrender.com/) · [GitHub Repository](https://github.com/tiwaritushar02/DevTrack)

> The live application uses employee accounts created by an administrator. Public registration is not required. The backend runs on a free Render instance, so the first request after inactivity may take a little longer.

## Features

- **Authentication and authorization:** JWT-based login, bcrypt password hashing, protected routes, role-based access control, and active-user verification.
- **Employee management:** Create employee accounts, assign roles, and manage employee profiles.
- **Project management:** Create, update, archive, and organize projects; manage project team members.
- **Issue tracking:** Report bugs and other issues, assign them to developers, set priorities, and track their status.
- **Collaboration:** Issue comments, screenshot attachments, activity history, and notifications.
- **Search and filtering:** Search issues and filter by priority or status with paginated results.
- **Progress monitoring:** Project progress and role-specific dashboards.

## User Roles

| Role | Responsibilities |
| --- | --- |
| Admin | Onboard employees, assign roles, and manage organisation projects. |
| Manager | Create and manage projects, organize teams, and assign issues. |
| Developer | Work on assigned issues and mark them as resolved. |
| Tester | Report issues, verify fixes, and close or reopen resolved issues. |

Project membership and organisation-level access checks restrict access to relevant resources.

## Issue Workflow

```mermaid
flowchart LR
    A[Open] --> B[In Progress]
    B --> C[Resolved]
    C --> D[Closed]
    C --> E[Reopened]
    E --> B
```

Developers move assigned issues into progress and resolve them. Testers verify the resolution and either close the issue or reopen it for further work.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React.js, Vite, JavaScript, CSS, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose, MongoDB Atlas |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| Middleware and uploads | CORS, Helmet, Express Rate Limit, Multer, Sharp |
| UI/UX | Figma |
| Deployment | Vercel (frontend), Render (backend) |
| Version control | Git, GitHub |

## Architecture

```mermaid
flowchart TD
    A[React Frontend - Vercel] -->|HTTPS REST API + Bearer Token| B[Express Backend - Render]
    B --> C[Authentication and Authorization Middleware]
    C --> D[Routes and Controllers]
    D --> E[Mongoose Models]
    E --> F[(MongoDB Atlas)]
```

The backend separates HTTP routing, request handling, business logic, authorization, and database operations into dedicated modules. The frontend communicates with the backend through REST APIs.

## Project Structure

```text
DevTrack/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   │   ├── seedAdmin.js
│   │   └── testWorkflow.js
│   ├── utils/
│   ├── index.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   └── styles/
│   ├── package.json
│   └── vercel.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 24 and npm
- Git
- A running local MongoDB instance or a MongoDB Atlas database

### 1. Clone the repository

```bash
git clone https://github.com/tiwaritushar02/DevTrack.git
cd DevTrack
```

### 2. Configure the backend

```bash
cd backend
npm ci
```

Create a private `.env` file in the backend directory:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/devtrack
JWT_SECRET=replace_with_a_random_secret
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
PASSWORD_RESET_ENABLED=false
```

Generate a unique JWT signing secret using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the output into `JWT_SECRET`. For Atlas, replace the local MongoDB URI with your own connection string.

### 3. Bootstrap an administrator

DevTrack requires an organisation and an initial administrator account.

From the backend directory, create or reuse a demo organisation in your **development database**:

```bash
node -r dotenv/config - <<'NODE'
const mongoose = require("mongoose");
const Organisation = require("./models/organisationModel");

(async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const organisation =
            await Organisation.findOne({ name: "DevTrack Demo" }) ||
            await Organisation.create({ name: "DevTrack Demo" });
        console.log("Organisation ID:", organisation._id.toString());
    } catch (error) {
        console.error("Organisation setup failed:", error.name);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
})();
NODE
```

Add the following variables to your private backend `.env`:

```env
ADMIN_NAME="DevTrack Admin"
ADMIN_EMAIL=admin@devtrack.test
ADMIN_PASSWORD=replace_with_your_own_strong_password
ADMIN_ORGANISATION_ID=replace_with_the_organisation_id
```

Run the administrator seed script:

```bash
node scripts/seedAdmin.js
```

Use a strong, unique password instead of the example placeholder.

### 4. Start the backend

```bash
npm start
```

Backend: `http://localhost:3000`

### 5. Configure and start the frontend

Open a second terminal from the repository root:

```bash
cd frontend
npm ci
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:3000/api
```

Start the development server:

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with the administrator account you created.

## API Overview

The API uses the `/api` prefix. Protected endpoints require an `Authorization: Bearer <token>` header and appropriate permissions.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Authenticate an employee |
| GET | `/auth/me` | Retrieve the authenticated user |
| POST | `/users` | Create an employee |
| GET | `/users` | Retrieve employees |
| POST | `/projects` | Create a project |
| GET | `/projects/:projectId` | Retrieve project details |
| POST | `/projects/:projectId/members` | Add a team member |
| POST | `/projects/:projectId/issues` | Create an issue |
| GET | `/projects/:projectId/issues` | List and filter issues |
| PATCH | `/projects/:projectId/issues/:issueId/assign` | Assign an issue |
| PATCH | `/projects/:projectId/issues/:issueId/status` | Update issue status |
| POST | `/projects/:projectId/issues/:issueId/comments` | Add an issue comment |
| GET | `/projects/:projectId/progress` | Retrieve project progress |
| GET | `/projects/:projectId/activity` | Retrieve project activity |
| GET | `/notifications` | Retrieve user notifications |

## Testing

A backend integration script exercises the core workflow, including authentication, employee creation, project membership, issue assignment, issue status changes, comments, progress, notifications, and activity.

With the local backend running and the script's test credentials configured, run:

```bash
cd backend
node scripts/testWorkflow.js
```

Run this against a development or dedicated test database, not production, because it creates test records.

## Deployment

| Component | Hosting |
| --- | --- |
| Frontend | [Vercel](https://dev-track-swart.vercel.app/) |
| Backend | [Render](https://devtrack-backend-rzad.onrender.com/) |
| Database | MongoDB Atlas |

The frontend uses `VITE_API_URL` to reach the deployed backend. The backend uses `FRONTEND_URL` to configure the permitted frontend origin. Vercel's rewrite configuration supports direct navigation to client-side routes such as `/login` and `/dashboard`.

Environment variables, database credentials, signing secrets, and administrator passwords must remain private. Never commit production secrets to GitHub. Password recovery requires SMTP configuration and is disabled in the current deployment.

## Future Improvements

- Enable production email-based password recovery.
- Expand automated testing and continuous integration.
- Introduce advanced project analytics and reporting.
- Add real-time issue and notification updates.

## Author

**Tushar Tiwari**  
B.Tech Computer Science and Engineering

[GitHub](https://github.com/tiwaritushar02)
