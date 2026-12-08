# broCodex – Real-Time Collaborative Code Editor

A real-time collaborative code editor that allows multiple users to work together, edit files, and see each other's activity in a shared coding environment.

## Features

### Collaborative Editing
- Real-time multi-user code editing.
- Shared document synchronization using Yjs.
- Monaco Editor integration.
- Remote cursor and selection visibility.
- User presence with individual colors.

### Multi-File Workspace
- Create and manage multiple files.
- Switch between files without losing collaborative state.
- Delete files with proper editor cleanup.
- Automatically handle the empty workspace when the last file is deleted.

### Shared Coding Environment
- Shared language selection across users.
- Supports JavaScript, TypeScript, Python, HTML, and CSS.
- Username validation and URL query parameter preservation.

### Real-Time User Presence
- Broadcast user colors and active files.
- Display collaborators' file and line status.
- Render remote selections and cursors.
- Clean up cursor listeners and editor decorations when switching files.

### Backend and Deployment
- Configurable server port using `PORT`.
- Configurable CORS origin using `CORS_ORIGIN`.
- Health endpoint reporting uptime and active connections.
- Dockerfile with production dependency installation.
- Docker health check and non-root runtime user.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| Monaco Editor | Code editing |
| Yjs | Collaborative document synchronization |
| MonacoBinding | Connects Yjs documents with Monaco |
| Socket.IO | Real-time communication |
| Node.js | Backend runtime |
| Docker | Containerization |

## Project Structure

```text
broCodex/
├── Backend/
│   └── server.js
├── Frontend/
│   └── src/
│       └── app/
│           ├── App.jsx
│           └── App.css
├── Dockerfile
└── README.md
```

## Getting Started

### Prerequisites
- Node.js and npm
- Git

### Clone the Repository

```bash
git clone https://github.com/HRISHIKESH-hackoff/broCodex.git
cd broCodex
```

### Install Dependencies

Install backend and frontend dependencies separately:

```bash
cd Backend
npm install
```

```bash
cd ../Frontend
npm install
```

### Configuration

Configure the backend environment using:

```env
PORT=3000
CORS_ORIGIN=http://localhost:5173
```

Adjust the values according to your local frontend and backend configuration.

### Run the Application

Use the development scripts defined in the respective `package.json` files to start the frontend and backend.

## Validation

The following checks have passed during development:

- Frontend ESLint checks.
- Frontend production build.
- Backend health endpoint verification.
- Configured CORS verification.
- Live Socket.IO connection-count verification.
- Yjs awareness serialization check.

**Note:** Docker image build has not yet been verified.

## Future Improvements

- Docker-based deployment and verification.
- Improved scalability for concurrent collaborative sessions.
- Enhanced workspace and file management.
- Additional editor customization.

## Author

**Hrishikesh Mandal**

- GitHub: [@HRISHIKESH-hackoff](https://github.com/HRISHIKESH-hackoff)

---

If you find this project interesting, consider giving the repository a star!
