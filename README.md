# UniBridge

UniBridge is a full-stack community platform for university users to share posts and blogs, interact through comments and bookmarks, follow people, receive notifications, and chat in real time.

## Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend:** Node.js, Express 5, Socket.IO
- **Database:** MongoDB with Mongoose
- **Integrations:** Cloudinary, Brevo email API

## Project Structure

```text
backend/   Express REST API and Socket.IO server
frontend/  Next.js web application
```

## Prerequisites

- Node.js 20 or newer
- npm
- MongoDB database
- Cloudinary account
- Brevo account for email delivery

## Setup

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/unibridge
JWT_SECRET=replace-with-a-long-random-secret
FRONTEND_URL=http://localhost:3000

CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

BREVO_API_KEY=your-brevo-api-key
```

Start the API:

```bash
npm run dev
```

The backend runs at `http://localhost:5000`. Health check: `http://localhost:5000/api/ping`.

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000
```

Start the web application:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Available Scripts

### Backend

| Command | Description |
| --- | --- |
| `npm run dev` | Start with Nodemon |
| `npm start` | Start the server |

### Frontend

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build |
| `npm start` | Start the production server |
| `npm run lint` | Run ESLint |

## Main Features

- Email registration, verification, login, and password reset
- Post and blog creation, editing, commenting, bookmarks, and upvotes
- Following users and personalized feed
- Notifications and moderation/reporting
- Direct conversations and group chat
- Real-time messages, typing indicators, presence, and read receipts
- Profile management and file/image uploads

## API Areas

The REST API is organized under these prefixes:

- `/api/auth`
- `/api/posts`
- `/api/users`
- `/api/chat`
- `/api/notifications`
- `/api/admin`

Chat Socket.IO events and frontend integration details are documented in [backend/chat/FRONTEND_INTEGRATION.md](backend/chat/FRONTEND_INTEGRATION.md).
