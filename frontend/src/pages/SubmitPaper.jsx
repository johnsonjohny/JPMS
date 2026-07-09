// Simple note: Author form page for uploading a new paper and metadata.
import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  FileText,
  UploadCloud,
  Type,
  User,
  Plus,
  Trash2,
  Tag,
  AlignLeft,
  ArrowLeft,
  Send,
  X,
  Loader2,
  AlertCircle,
  FileCheck,
  Paperclip
} from "lucide-react";

export default function SubmitPaper() {
  const MAX_KEYWORDS = 7;
  const MAX_ABSTRACT_WORDS = 300;
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  // =========================
  // STATE
  // =========================
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [coAuthors, setCoAuthors] = useState([""]);
  const [abstract, setAbstract] = useState("");
  const [abstractError, setAbstractError] = useState("");
  const [keywords, setKeywords] = useState("");
  const [keywordError, setKeywordError] = useState("");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isDragging, setIsDragging] = useState(false);

  const parseKeywords = (value) =>
    value
      .split(/[,;\n]+/)
      .map((k) => k.trim())
      .filter(Boolean);

  const countWords = (value) =>
    value.trim().length === 0 ? 0 : value.trim().split(/\s+/).length;

  // =========================
  // AUTH GUARD
  // =========================
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const loadAuthor = async () => {
      try {
        const res = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const fullName = res.data?.full_name || "";
        setAuthorName(fullName);
      } catch (err) {
        if (err.response?.status === 401) navigate("/login");
      }
    };

    loadAuthor();
  }, [token, navigate]);

  // =========================
  // HANDLERS
  // =========================
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile) => {
    if (selectedFile.type !== "application/pdf") {
      setError("Only PDF files are allowed.");
      return;
    }
    // Max 10MB
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10MB.");
      return;
    }
    setFile(selectedFile);
    setError("");
  };

  // Drag and Drop Handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setKeywordError("");
    setAbstractError("");

    if (!file) {
      setError("Please upload a PDF manuscript file.");
      return;
    }

    const trimmedAuthorName = authorName.trim();
    if (!trimmedAuthorName) {
      setError("Please enter author name.");
      return;
    }

    const abstractWordCount = countWords(abstract);
    if (abstractWordCount === 0) {
      setAbstractError("Abstract is required.");
      return;
    }
    if (abstractWordCount > MAX_ABSTRACT_WORDS) {
      setAbstractError(`Abstract can have maximum ${MAX_ABSTRACT_WORDS} words.`);
      return;
    }

    const parsedKeywords = parseKeywords(keywords);

    if (parsedKeywords.length === 0) {
      setKeywordError("Please add at least 1 keyword.");
      return;
    }

    if (parsedKeywords.length > MAX_KEYWORDS) {
      setKeywordError(`You can add maximum ${MAX_KEYWORDS} keywords.`);
      return;
    }

    const formData = new FormData();
    const cleanedCoAuthors = coAuthors.map((n) => n.trim()).filter(Boolean);
    formData.append("title", title);
    formData.append("abstract", abstract);
    formData.append("keywords", parsedKeywords.join(", "));
    formData.append("author_name", trimmedAuthorName);
    formData.append("co_authors", JSON.stringify(cleanedCoAuthors));
    formData.append("file", file);

    try {
      setLoading(true);
      await axios.post(
        "https://jpms-2.onrender.com/papers/submit",
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      navigate("/author-dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Paper submission failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // =========================
  // UI
  // =========================
  return (
    <div className="dashboard-container">
      
      {/* HEADER */}
      <div className="dashboard-header" style={{ alignItems: "center", marginBottom: '2rem' }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <button
            onClick={() => navigate("/author-dashboard")}
            className="secondary-btn"
            style={{ padding: "8px 12px", border: "1px solid var(--border)", borderRadius: "8px" }}
            title="Go Back"
          >
            <ArrowLeft size={20} /> Back
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.8rem" }}>New Submission</h1>
            <p className="subtitle" style={{ margin: "4px 0 0 0" }}>
              Fill in the details and upload your manuscript.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        
        {/* GRID LAYOUT */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', 
          gap: '2rem' 
        }}>

          {/* LEFT COLUMN: DETAILS */}
          <div className="card" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileText className="text-primary" size={20} /> Manuscript Details
            </h3>

            {/* AUTHOR NAME */}
            <div className="form-group">
              <label className="form-label">Author Name</label>
              <div className="input-wrapper" style={{ background: '#f8fafc' }}>
                <User size={18} className="input-icon" />
                <input
                  type="text"
                  className="form-input with-icon"
                  placeholder="Enter author name"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  required
                  style={{ background: 'transparent' }}
                />
              </div>
            </div>

            {/* CO-AUTHORS (NAMES ONLY) */}
            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                <label className="form-label" style={{ marginBottom: 0 }}>Co-Authors (Name Only)</label>
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setCoAuthors((prev) => [...prev, ""])}
                  style={{ padding: "6px 10px", fontSize: "0.8rem" }}
                >
                  <Plus size={14} /> Add
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {coAuthors.map((name, idx) => (
                  <div key={`co-author-${idx}`} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <div className="input-wrapper" style={{ background: "#f8fafc", flex: 1 }}>
                      <User size={18} className="input-icon" />
                      <input
                        type="text"
                        className="form-input with-icon"
                        placeholder={`Co-author ${idx + 1} name`}
                        value={name}
                        onChange={(e) =>
                          setCoAuthors((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        style={{ background: "transparent" }}
                      />
                    </div>
                    <button
                      type="button"
                      className="action-icon-btn"
                      title="Remove co-author"
                      onClick={() =>
                        setCoAuthors((prev) => {
                          const next = prev.filter((_, i) => i !== idx);
                          return next.length > 0 ? next : [""];
                        })
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* TITLE */}
            <div className="form-group">
              <label className="form-label">Paper Title</label>
              <div className="input-wrapper" style={{ background: '#f8fafc' }}>
                <Type size={18} className="input-icon" />
                <input
                  type="text"
                  className="form-input with-icon"
                  placeholder="Enter the full title..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  style={{ background: 'transparent' }}
                />
              </div>
            </div>

            {/* KEYWORDS */}
            <div className="form-group">
              <label className="form-label">Keywords</label>
              <div className="input-wrapper" style={{ background: '#f8fafc' }}>
                <Tag size={18} className="input-icon" />
                <input
                  type="text"
                  className="form-input with-icon"
                  placeholder="e.g., Machine Learning, Neural Networks"
                  value={keywords}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    const parsed = parseKeywords(nextValue);

                    if (parsed.length > MAX_KEYWORDS) {
                      setKeywordError(`You can add maximum ${MAX_KEYWORDS} keywords.`);
                    } else {
                      setKeywordError("");
                    }
                    setKeywords(nextValue);
                  }}
                  required
                  style={{ background: 'transparent' }}
                />
              </div>
              <div style={{ marginTop: "6px", fontSize: "0.8rem", color: keywordError ? "#dc2626" : "var(--text-muted)" }}>
                {keywordError || `${parseKeywords(keywords).length}/${MAX_KEYWORDS} keywords`}
              </div>
            </div>

            {/* ABSTRACT */}
            <div className="form-group">
              <label className="form-label">Abstract</label>
              <div className="input-wrapper" style={{ alignItems: "flex-start", background: '#f8fafc' }}>
                <AlignLeft size={18} className="input-icon" style={{ marginTop: "12px" }} />
                <textarea
                  className="form-input with-icon"
                  rows="8"
                  placeholder="Paste your abstract here..."
                  value={abstract}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    const wordCount = countWords(nextValue);
                    if (wordCount > MAX_ABSTRACT_WORDS) {
                      setAbstractError(`Abstract can have maximum ${MAX_ABSTRACT_WORDS} words.`);
                    } else {
                      setAbstractError("");
                    }
                    setAbstract(nextValue);
                  }}
                  style={{ resize: "vertical", lineHeight: "1.6", background: 'transparent' }}
                  required
                />
              </div>
              <div style={{ marginTop: "6px", fontSize: "0.8rem", color: abstractError ? "#dc2626" : "var(--text-muted)" }}>
                {abstractError || `${countWords(abstract)}/${MAX_ABSTRACT_WORDS} words`}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: UPLOAD & ACTIONS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            
            {/* UPLOAD CARD */}
            <div className="card" style={{ padding: '2rem' }}>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Paperclip className="text-primary" size={20} /> File Upload
              </h3>

              {error && (
                <div className="alert-box status-red" style={{ marginBottom: "1.5rem", padding: "10px", display: "flex", alignItems: "center", gap: "10px", borderRadius: "8px" }}>
                  <AlertCircle size={18} />
                  <span style={{ fontSize: '0.9rem' }}>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Manuscript (PDF)</label>

                <div
                  className={`file-upload-box ${isDragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => !file && document.getElementById("file-upload").click()}
                  style={{
                    border: `2px dashed ${isDragging ? "var(--primary)" : "var(--border)"}`,
                    backgroundColor: isDragging ? "#eff6ff" : (file ? "#fff" : "#f8fafc"),
                    borderRadius: "12px",
                    padding: "2.5rem 1.5rem",
                    textAlign: "center",
                    cursor: file ? "default" : "pointer",
                    transition: "all 0.2s ease",
                    position: 'relative'
                  }}
                >
                  <input
                    id="file-upload"
                    type="file"
                    accept="application/pdf"
                    style={{ display: "none" }}
                    onChange={handleFileChange}
                  />

                  {file ? (
                    <div style={{ display: "flex", flexDirection: 'column', alignItems: "center", gap: "10px" }}>
                      <div style={{ background: "#dcfce7", padding: "12px", borderRadius: "50%", color: "#166534" }}>
                        <FileCheck size={32} />
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <p style={{ fontWeight: "600", color: "var(--text-main)", marginBottom: "4px" }}>{file.name}</p>
                        <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                      <button
                        type="button"
                        className="secondary-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFile(null);
                        }}
                        style={{ marginTop: '10px', fontSize: '0.85rem', padding: '6px 12px' }}
                      >
                        Change File
                      </button>
                    </div>
                  ) : (
                    <div style={{ color: "var(--text-muted)" }}>
                      <div style={{ background: "#eff6ff", width: "fit-content", margin: "0 auto 15px", padding: "12px", borderRadius: "50%" }}>
                        <UploadCloud size={32} style={{ color: "var(--primary)" }} />
                      </div>
                      <p style={{ margin: 0, fontWeight: "600", color: "var(--text-main)" }}>Click or Drag to Upload</p>
                      <p style={{ margin: "6px 0 0 0", fontSize: "0.85rem" }}>PDF only, Max 10MB</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ACTION CARD */}
            <div className="card" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Ready to submit?</span>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => navigate("/author-dashboard")}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="primary-btn"
                    disabled={
                      loading ||
                      !file ||
                      !title ||
                      !authorName.trim() ||
                      !!abstractError ||
                      countWords(abstract) === 0 ||
                      !!keywordError ||
                      parseKeywords(keywords).length === 0
                    }
                    style={{ padding: "0.8rem 1.5rem" }}
                  >
                    {loading ? (
                      <>
                        <Loader2 size={18} className="spin-icon" /> Processing...
                      </>
                    ) : (
                      <>
                        <Send size={18} /> Submit
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </form>
    </div>
  );
}
