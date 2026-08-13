import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getStoredUser() {
  try { return JSON.parse(localStorage.getItem("blog_user") || "null"); } catch { return null; }
}
function getToken() { return localStorage.getItem("blog_token"); }

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Something went wrong");
  return data;
}

function App() {
  const [user, setUser] = useState(getStoredUser());
  const [view, setView] = useState("home");
  const [selectedId, setSelectedId] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const loadPosts = async () => {
    try { setPosts(await api("/posts")); }
    catch (e) { setNotice(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadPosts(); }, []);

  const visiblePosts = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return posts;
    return posts.filter(p => `${p.title} ${p.content} ${p.author?.name}`.toLowerCase().includes(q));
  }, [posts, search]);

  function loginSuccess(data) {
    localStorage.setItem("blog_token", data.token);
    localStorage.setItem("blog_user", JSON.stringify(data.user));
    setUser(data.user); setView("home"); setNotice("Welcome back!");
  }
  function logout() {
    localStorage.removeItem("blog_token");
    localStorage.removeItem("blog_user");
    setUser(null); setView("home");
  }

  if (view === "auth") return <Auth mode={authMode} onMode={setAuthMode} onSuccess={loginSuccess} onBack={() => setView("home")} />;
  if (view === "post") return <PostDetail id={selectedId} user={user} onBack={() => setView("home")} onLogin={() => setView("auth")} onRefresh={loadPosts} setNotice={setNotice} />;
  if (view === "editor") return <Editor user={user} editing={editing} onDone={() => { setEditing(null); setView("home"); loadPosts(); }} onCancel={() => { setEditing(null); setView("home"); }} />;

  return (
    <div>
      <Header user={user} onHome={() => setView("home")} onLogin={() => setView("auth")} onLogout={logout} onCreate={() => { setEditing(null); setView("editor"); }} />
      <main className="container">
        <section className="hero">
          <div>
            <span className="eyebrow">TASK 4 • BLOG PLATFORM</span>
            <h1>Write. Share. Discuss.</h1>
            <p>A full-stack blogging platform where users can publish posts and interact through comments.</p>
            {user ? <button className="primary" onClick={() => { setEditing(null); setView("editor"); }}>Create a post</button> : <button className="primary" onClick={() => setView("auth")}>Get started</button>}
          </div>
          <div className="hero-card"><span>✍️</span><strong>{posts.length}</strong><small>published posts</small></div>
        </section>

        {notice && <div className="notice">{notice}<button onClick={() => setNotice("")}>×</button></div>}

        <section className="toolbar">
          <div><h2>Latest posts</h2><p>Discover stories from the community.</p></div>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search posts..." />
        </section>

        {loading ? <div className="empty">Loading posts...</div> :
          visiblePosts.length === 0 ? <div className="empty">No posts found. Be the first to publish!</div> :
          <div className="grid">{visiblePosts.map(post => <PostCard key={post._id} post={post} user={user} onOpen={() => { setSelectedId(post._id); setView("post"); }} onEdit={() => { setEditing(post); setView("editor"); }} onDelete={async () => { if (!confirm("Delete this post?")) return; try { await api(`/posts/${post._id}`, { method: "DELETE" }); loadPosts(); } catch(e) { setNotice(e.message); } }} />)}</div>
        }
      </main>
      <footer>BlogSpace • Full-stack Blog Platform with Comments</footer>
    </div>
  );
}

function Header({ user, onHome, onLogin, onLogout, onCreate }) {
  return <header><div className="nav container"><button className="brand" onClick={onHome}>Blog<span>Space</span></button><nav><button onClick={onHome}>Home</button>{user ? <><button onClick={onCreate}>Write</button><span className="user">Hi, {user.name}</span><button className="ghost" onClick={onLogout}>Logout</button></> : <button className="ghost" onClick={onLogin}>Login / Register</button>}</nav></div></header>;
}

function PostCard({ post, user, onOpen, onEdit, onDelete }) {
  const mine = user && post.author?._id === user.id;
  return <article className="card">
    <div className="card-body">
      <div className="meta"><span>{post.author?.name || "Author"}</span><span>•</span><span>{new Date(post.createdAt).toLocaleDateString()}</span></div>
      <h3 onClick={onOpen}>{post.title}</h3>
      <p>{post.content.slice(0, 180)}{post.content.length > 180 ? "…" : ""}</p>
      <div className="card-bottom"><span>💬 {post.commentCount} comments</span><button className="link" onClick={onOpen}>Read more →</button></div>
      {mine && <div className="actions"><button onClick={onEdit}>Edit</button><button className="danger-link" onClick={onDelete}>Delete</button></div>}
    </div>
  </article>;
}

function Auth({ mode, onMode, onSuccess, onBack }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault(); setError("");
    try { const data = await api(`/auth/${mode === "login" ? "login" : "register"}`, { method: "POST", body: JSON.stringify(form) }); onSuccess(data); }
    catch (e) { setError(e.message); }
  };
  return <div className="auth-page"><div className="auth-card"><button className="back" onClick={onBack}>← Back</button><div className="logo-big">Blog<span>Space</span></div><h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1><p>{mode === "login" ? "Sign in to continue." : "Join the community and start writing."}</p>{error && <div className="error">{error}</div>}
    <form onSubmit={submit}>{mode === "register" && <label>Name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} placeholder="Your name" /></label>}<label>Email<input type="email" required value={form.email} onChange={e => setForm({...form,email:e.target.value})} placeholder="you@example.com" /></label><label>Password<input type="password" minLength="6" required value={form.password} onChange={e => setForm({...form,password:e.target.value})} placeholder="Minimum 6 characters" /></label><button className="primary full">{mode === "login" ? "Login" : "Register"}</button></form>
    <p className="switch">{mode === "login" ? "Don't have an account?" : "Already have an account?"} <button onClick={() => onMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Register" : "Login"}</button></p></div></div>;
}

function Editor({ editing, onDone, onCancel }) {
  const [title, setTitle] = useState(editing?.title || "");
  const [content, setContent] = useState(editing?.content || "");
  const [error, setError] = useState("");
  const submit = async e => {
    e.preventDefault(); setError("");
    try {
      const data = { title, content };
      if (editing) await api(`/posts/${editing._id}`, { method: "PUT", body: JSON.stringify(data) });
      else await api("/posts", { method: "POST", body: JSON.stringify(data) });
      onDone();
    } catch(e) { setError(e.message); }
  };
  return <div><Header user={getStoredUser()} onHome={onCancel} onLogin={() => {}} onLogout={() => {}} onCreate={() => {}} /><main className="container narrow"><div className="editor card"><span className="eyebrow">{editing ? "EDIT POST" : "NEW POST"}</span><h1>{editing ? "Edit your post" : "Create a new post"}</h1>{error && <div className="error">{error}</div>}<form onSubmit={submit}><label>Title<input required maxLength="150" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Enter a compelling title" /></label><label>Content<textarea required rows="14" value={content} onChange={e=>setContent(e.target.value)} placeholder="Write your story..." /></label><div className="form-actions"><button type="button" onClick={onCancel}>Cancel</button><button className="primary">{editing ? "Update post" : "Publish post"}</button></div></form></div></main></div>;
}

function PostDetail({ id, user, onBack, onLogin, onRefresh, setNotice }) {
  const [data, setData] = useState(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const load = async () => { try { setData(await api(`/posts/${id}`)); } catch(e) { setError(e.message); } };
  useEffect(() => { load(); }, [id]);
  if (!data) return <div className="container"><button className="back" onClick={onBack}>← Back</button><div className="empty">{error || "Loading..."}</div></div>;
  const submitComment = async e => { e.preventDefault(); if (!user) return onLogin(); try { await api(`/posts/${id}/comments`, { method:"POST", body:JSON.stringify({content:comment}) }); setComment(""); load(); onRefresh(); } catch(e) { setError(e.message); } };
  const deleteComment = async cid => { try { await api(`/comments/${cid}`, {method:"DELETE"}); load(); onRefresh(); } catch(e) { setNotice(e.message); } };
  return <><Header user={user} onHome={onBack} onLogin={onLogin} onLogout={() => {localStorage.clear(); location.reload();}} onCreate={onLogin} /><main className="container narrow"><button className="back" onClick={onBack}>← All posts</button><article className="post-full"><div className="meta">{data.post.author?.name} • {new Date(data.post.createdAt).toLocaleDateString()}</div><h1>{data.post.title}</h1><div className="content">{data.post.content.split("\n").map((x,i)=><p key={i}>{x}</p>)}</div></article><section className="comments"><h2>Comments ({data.comments.length})</h2>{user ? <form className="comment-form" onSubmit={submitComment}><textarea required value={comment} onChange={e=>setComment(e.target.value)} placeholder="Share your thoughts..." rows="3" /><button className="primary">Post comment</button></form> : <div className="login-prompt">Please <button onClick={onLogin}>login</button> to leave a comment.</div>}{data.comments.map(c=><div className="comment" key={c._id}><div><strong>{c.author?.name}</strong><span>{new Date(c.createdAt).toLocaleString()}</span></div><p>{c.content}</p>{user?.id === c.author?._id && <button className="danger-link" onClick={()=>deleteComment(c._id)}>Delete</button>}</div>)}</section></main></>;
}

createRoot(document.getElementById("root")).render(<App />);
