# Task 4 – Blog Platform with Comments

A full-stack blog platform built with React + Vite, Node.js + Express and MongoDB.

## Features
- User registration and login
- JWT authentication
- Create, edit and delete your own blog posts
- Public blog feed
- View individual posts
- Comments for authenticated users
- Delete your own comments
- REST API
- MongoDB/Mongoose database integration
- Responsive UI

## Requirements
- Node.js 18+
- MongoDB local or MongoDB Atlas

## 1. Backend setup
Open a terminal:

```bash
cd backend
npm install
copy .env.example .env
```

Edit `.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/blog_platform
JWT_SECRET=change_this_to_a_long_random_secret
CLIENT_URL=http://localhost:5173
```

Start backend:

```bash
npm run dev
```

## 2. Frontend setup
Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173

## 3. MongoDB
If MongoDB is installed locally, make sure the MongoDB service is running.

For MongoDB Atlas, replace `MONGO_URI` with your Atlas connection string.

## Demo flow
1. Register a new account.
2. Login.
3. Create a blog post.
4. Open the post and add a comment from another account.
5. Edit/delete your own post or comment.

## API
- POST `/api/auth/register`
- POST `/api/auth/login`
- GET `/api/posts`
- GET `/api/posts/:id`
- POST `/api/posts`
- PUT `/api/posts/:id`
- DELETE `/api/posts/:id`
- POST `/api/posts/:id/comments`
- DELETE `/api/comments/:id`
- GET `/api/health`
