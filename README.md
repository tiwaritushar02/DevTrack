
# DevTrack

**Track issues. Collaborate better.**

DevTrack is a full-stack, role-based project management and issue tracking application designed for software development teams. It streamlines employee management, project collaboration, bug tracking, and progress monitoring through a centralized workspace.

## Live Application

- [Live Demo](https://dev-track-swart.vercel.app/)
- [Backend API](https://devtrack-backend-rzad.onrender.com/)
- [GitHub Repository](https://github.com/tiwaritushar02/DevTrack)

## Key Features

- Role-based authentication and authorization
- Employee onboarding and management
- Project creation and team management
- Issue and bug tracking
- Issue assignment and priority management
- Issue status monitoring
- Comments and screenshot attachments
- Role-specific dashboards
- User profile management
- RESTful API architecture

## User Roles

| Role | Responsibilities |
|---|---|
| Admin | Manage employees and assign roles |
| Project Manager | Manage projects, teams and issues |
| Developer | Work on assigned issues and update progress |
| Tester | Report bugs and verify fixes |

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | React.js, Vite, CSS, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose, MongoDB Atlas |
| Authentication | JWT, bcrypt |
| Security | Helmet, CORS, Express Rate Limit |
| File Uploads | Multer, Sharp |
| UI/UX Design | Figma |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git, GitHub |

## Screenshots

### Login Page

<!-- Add login page screenshot here -->

### Admin Dashboard

<!-- Add admin dashboard screenshot here -->

### Employee Management

<!-- Add employee management screenshot here -->

### Project Management

<!-- Add project management screenshot here -->

### Issue Tracking

<!-- Add issue tracking screenshot here -->

## System Architecture

<!-- Add system architecture diagram here -->

The application follows a modular client-server architecture. The React frontend communicates with the Express backend through REST APIs. The backend handles authentication, authorization, application logic, and database operations using MongoDB and Mongoose.

## Application Workflow

1. Admin creates employee accounts and assigns roles.
2. Project Manager creates projects and assigns team members.
3. Issues are reported and assigned to developers.
4. Developers work on issues and update their status.
5. Testers verify resolved issues.
6. Project progress is monitored through dashboards.

## Security

- Password hashing using bcrypt
- JWT-based authentication
- Role-based access control (RBAC)
- Login rate limiting
- CORS configuration
- HTTP security headers
- Environment-based secret management

## Local Installation

Clone the repository:

```bash
git clone https://github.com/tiwaritushar02/DevTrack.git
cd DevTrack
```

### Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
PORT=3000
MONGO_URI=mongodb://localhost:27017/devtrack
JWT_SECRET=your_secure_random_secret
FRONTEND_URL=http://localhost:5173
PASSWORD_RESET_ENABLED=false
```

Start the backend:

```bash
npm start
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure `VITE_API_URL` in the frontend `.env` file according to the backend API configuration.

## Deployment

- Frontend: Vercel
- Backend: Render
- Database: MongoDB Atlas

**Note:** The backend runs on Render's free instance. The first request after inactivity may experience a cold-start delay.

## Future Improvements

- Database query and indexing optimization
- API response caching
- Pagination for large datasets
- React lazy loading and code splitting
- Improved loading indicators and skeleton screens
- Email notifications
- Real-time issue updates
- Advanced project analytics
- Automated testing and CI/CD

## Learning Outcomes

- Full-stack web application development
- REST API design and implementation
- Authentication and authorization
- Role-based access control
- Database schema design
- Modular backend architecture
- Cloud deployment
- Git-based version control

## Developer

**Tushar Tiwari**

B.Tech Computer Science and Engineering  
Graphic Era Hill University

[GitHub Profile](https://github.com/tiwaritushar02)

### Live inbox deployment

Run the Express web service on Render with `npm start` from `backend`. The API and Socket.io share the Render-provided `PORT`. Set `FRONTEND_URL` to the exact HTTPS origin of the production Vercel app, for example `https://example.vercel.app`. Use the same hostname to open DevTrack. Other browser origins, including preview domains, are rejected.

In the Vercel frontend build, set `VITE_API_URL` to the public Render API URL, for example `https://example.onrender.com/api`, and rebuild. The browser connects directly to that origin over secure WebSockets at `/socket.io/`. The SPA rewrite stays unchanged. Keep the JWT secret and MongoDB URI on Render only.

Live delivery assumes one backend instance. Multiple replicas require a shared Socket.io adapter. The database keeps the inbox through a restart. Reconnecting clients reload their inbox and unread count, and Refresh works when WebSockets are unavailable.

To test locally, install dependencies in both packages and run `TEST_MONGO_PORT=27017 npx playwright test tests/notifications.spec.js` from `frontend` with a disposable loopback MongoDB. This test starts isolated frontend and API servers and removes its randomly named database afterward.

### GitHub integration

See [GitHub App setup and operations](docs/github-app.md) for Render variables, repository permissions, callback and webhook URLs, delivery recovery and testing. After connecting a repository from a project's GitHub tab, include the issue key displayed in DevTrack (for example, `DEV-101`) in a commit message or pull request description.
