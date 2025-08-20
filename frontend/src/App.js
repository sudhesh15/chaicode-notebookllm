// src/App.js
import { useCallback, useMemo, useRef, useState } from "react";
import axios from "axios";
import "./styles.css";

const API_BASE =
  process.env.REACT_APP_API_BASE || ""; // set to "http://localhost:5000" if not using CRA proxy

export default function App() {
  const [file, setFile] = useState(null);
  const [link, setLink] = useState("");
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [indexing, setIndexing] = useState(false);
  const [sources, setSources] = useState([]);
  const dropRef = useRef(null);

  const fileLabel = useMemo(() => {
    if (!file) return "Choose a PDF/CSV or drop it here";
    return `${file.name} (${Math.round(file.size / 1024)} KB)`;
  }, [file]);

  const toast = (msg, type = "ok") => {
    const t = document.createElement("div");
    t.className = `toast toast-${type}`;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"));
    setTimeout(() => {
      t.classList.remove("show");
      setTimeout(() => t.remove(), 300);
    }, 3000);
  };

  // --- Upload PDF/CSV ---
  const handleFileUpload = async () => {
    if (!file) return toast("No file selected", "warn");
    setIndexing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await axios.post(`${API_BASE}/api/index/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSources((s) => [
        { type: "file", label: file.name, when: new Date().toISOString() },
        ...s,
      ]);
      setFile(null);
      toast("File indexed successfully ✅");
    } catch (err) {
      console.error(err);
      toast(err?.response?.data?.error || "Upload failed", "err");
    } finally {
      setIndexing(false);
    }
  };

  // --- Add URL or Text ---
  // --- Add URL or Text ---
const handleUrlOrText = async () => {
  if (!link && !text) return toast("Enter a URL or paste some text", "warn");
  setIndexing(true);
  try {
    const payload = { input: link || text };
    console.log("👉 Sending to backend:", payload);
    const url = `${API_BASE}/api/index/url-or-text`;
    console.log("➡️ POST", url);
    await axios.post(url, payload);

    console.log("✅ Backend responded OK for", link || text);

    setSources((s) => [
      {
        type: link ? "link" : "text",
        label: link || (text.length > 28 ? text.slice(0, 28) + "..." : text),
        when: new Date().toISOString(),
      },
      ...s,
    ]);
    setLink("");
    setText("");
    toast("Content indexed successfully ✅");
  } catch (err) {
    console.error("❌ Indexing failed:", err?.response?.data || err.message);
    toast(err?.response?.data?.error || "Indexing failed", "err");
  } finally {
    setIndexing(false);
  }
};


  // --- Chat ---
  const handleChat = async () => {
    if (!query.trim()) return;
    const q = query.trim();
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuery("");
    setLoading(true);
    try {
      const { data } = await axios.post(`${API_BASE}/api/chat`, { query: q });
      const ai = data?.response || "No response";
      setMessages((prev) => [...prev, { role: "ai", text: ai }]);
    } catch (err) {
      console.error(err);
      toast(err?.response?.data?.error || "Chat failed", "err");
      setMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry, I hit an error while answering." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // --- Drag & Drop for files ---
  const onDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const f = e.dataTransfer.files?.[0];
    if (!f) return;
    if (!/(\.pdf|\.csv)$/i.test(f.name)) {
      toast("Only .pdf or .csv files are allowed", "warn");
      return;
    }
    setFile(f);
  }, []);
  const onDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.add("drop-active");
  }, []);
  const onDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    dropRef.current?.classList.remove("drop-active");
  }, []);

  return (
    <div className="app-shell">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">📒</div>
          <div className="brand-text">
            <div className="title">NotebookLLM</div>
            <div className="subtitle">Index • Ask • Learn</div>
          </div>
        </div>

        <div className="panel">
          <div
            ref={dropRef}
            className="dropzone"
            onDrop={onDrop}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
          >
            <input
              id="file"
              type="file"
              accept=".pdf,.csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              style={{ display: "none" }}
            />
            <label htmlFor="file" className="file-label">
              <div className="file-title">{fileLabel}</div>
              <div className="file-sub">PDF or CSV</div>
            </label>
          </div>
          <button
            className="btn primary w-full"
            onClick={handleFileUpload}
            disabled={!file || indexing}
          >
            {indexing ? "Indexing..." : "Upload & Index"}
          </button>
        </div>

        <div className="panel">
          <div className="field">
            <label className="label">Website / YouTube URL</label>
            <input
              className="input"
              placeholder="https://..."
              value={link}
              onChange={(e) => setLink(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="label">Or paste raw text</label>
            <textarea
              className="textarea"
              rows={5}
              placeholder="Paste text to index…"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <button
            className="btn ghost w-full"
            onClick={handleUrlOrText}
            disabled={indexing || (!link && !text)}
          >
            {indexing ? "Indexing..." : "Add Content"}
          </button>
        </div>

        <div className="panel">
          <div className="panel-title">Recent Sources</div>
          <div className="sources">
            {sources.length === 0 && (
              <div className="muted">No sources yet. Upload or paste to start.</div>
            )}
            {sources.map((s, i) => (
              <div key={i} className="source-item">
                <span className={`badge ${s.type}`}>{s.type}</span>
                <span className="source-text" title={s.label}>
                  {s.label}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="footer">
          <div className="muted">Backend: /api/index & /api/chat</div>
        </div>
      </aside>

      {/* Chat */}
      <main className="chat-area">
        <div className="chat-scroll">
          {messages.length === 0 && (
            <div className="empty">
              <h2>Ask anything about your data</h2>
              <p>Upload a PDF/CSV, paste a URL or text on the left—then chat here.</p>
              <ul className="tips">
                <li>“Summarize the document.”</li>
                <li>“List key points.”</li>
                <li>“Answer: what is X?”</li>
              </ul>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              key={i}
              className={`bubble ${m.role === "user" ? "me" : "ai"}`}
            >
              {m.text}
            </div>
          ))}
          {loading && <div className="loader">Thinking…</div>}
        </div>

        <div className="composer">
          <input
            className="input"
            placeholder="Ask me anything…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleChat()}
          />
          <button className="btn primary" onClick={handleChat} disabled={loading}>
            Send
          </button>
        </div>
      </main>
    </div>
  );
}
