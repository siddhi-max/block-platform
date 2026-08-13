import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

dotenv.config();

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173" }));
app.use(express.json());

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 6 }
}, { timestamps: true });

const postSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  content: { type: String, required: true, trim: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

const commentSchema = new mongoose.Schema({
  content: { type: String, required: true, trim: true, maxlength: 500 },
  post: { type: mongoose.Schema.Types.ObjectId, ref: "Post", required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

const User = mongoose.model("User", userSchema);
const Post = mongoose.model("Post", postSchema);
const Comment = mongoose.model("Comment", commentSchema);

function tokenFor(user) {
  return jwt.sign({ id: user._id.toString(), name: user.name, email: user.email }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

function auth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Authentication required" });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

app.get("/api/health", (req, res) => res.json({ ok: true, message: "Blog API is running" }));

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: "Name, email and password are required" });
    if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" });

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: "Email already registered" });

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email: email.toLowerCase(), password: hashed });
    res.status(201).json({
      token: tokenFor(user),
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (e) {
    res.status(500).json({ message: "Registration failed", error: e.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase() });
    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    res.json({
      token: tokenFor(user),
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (e) {
    res.status(500).json({ message: "Login failed", error: e.message });
  }
});

app.get("/api/posts", async (req, res) => {
  try {
    const posts = await Post.find()
      .populate("author", "name email")
      .sort({ createdAt: -1 });
    const counts = await Comment.aggregate([
      { $group: { _id: "$post", count: { $sum: 1 } } }
    ]);
    const map = Object.fromEntries(counts.map(x => [x._id.toString(), x.count]));
    res.json(posts.map(p => ({ ...p.toObject(), commentCount: map[p._id.toString()] || 0 })));
  } catch (e) {
    res.status(500).json({ message: "Could not load posts" });
  }
});

app.get("/api/posts/:id", async (req, res) => {
  try {
    const post = await Post.findById(req.params.id).populate("author", "name email");
    if (!post) return res.status(404).json({ message: "Post not found" });
    const comments = await Comment.find({ post: post._id }).populate("author", "name").sort({ createdAt: 1 });
    res.json({ post, comments });
  } catch {
    res.status(400).json({ message: "Invalid post id" });
  }
});

app.post("/api/posts", auth, async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title?.trim() || !content?.trim()) return res.status(400).json({ message: "Title and content are required" });
    const post = await Post.create({ title, content, author: req.user.id });
    await post.populate("author", "name email");
    res.status(201).json(post);
  } catch (e) {
    res.status(500).json({ message: "Could not create post" });
  }
});

app.put("/api/posts/:id", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.author.toString() !== req.user.id) return res.status(403).json({ message: "You can only edit your own posts" });

    post.title = req.body.title?.trim() || post.title;
    post.content = req.body.content?.trim() || post.content;
    await post.save();
    await post.populate("author", "name email");
    res.json(post);
  } catch {
    res.status(400).json({ message: "Could not update post" });
  }
});

app.delete("/api/posts/:id", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.author.toString() !== req.user.id) return res.status(403).json({ message: "You can only delete your own posts" });
    await Comment.deleteMany({ post: post._id });
    await post.deleteOne();
    res.json({ message: "Post deleted successfully" });
  } catch {
    res.status(400).json({ message: "Could not delete post" });
  }
});

app.post("/api/posts/:id/comments", auth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (!req.body.content?.trim()) return res.status(400).json({ message: "Comment cannot be empty" });
    const comment = await Comment.create({ content: req.body.content.trim(), post: post._id, author: req.user.id });
    await comment.populate("author", "name");
    res.status(201).json(comment);
  } catch {
    res.status(500).json({ message: "Could not add comment" });
  }
});

app.delete("/api/comments/:id", auth, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);
    if (!comment) return res.status(404).json({ message: "Comment not found" });
    if (comment.author.toString() !== req.user.id) return res.status(403).json({ message: "You can only delete your own comments" });
    await comment.deleteOne();
    res.json({ message: "Comment deleted successfully" });
  } catch {
    res.status(400).json({ message: "Could not delete comment" });
  }
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
