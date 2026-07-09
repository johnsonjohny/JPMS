// Simple note: Author dashboard showing submission stats and quick actions.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  FileText,
  CheckCircle,
  Clock,
  Plus,
  Files,
  ChevronRight,
  LogOut,
  Sparkles,
  ArrowUpRight,
  Calendar,
  Activity,
  XCircle,
  Loader2,
  User,
  Zap,
  History
} from "lucide-react";
import JournalFlowLogo from "../components/JournalFlowLogo";

export default function AuthorDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  // =========================
  // STATE
  // =========================
  const [user, setUser] = useState({ name: "", email: "", role: "AUTHOR", profilePicture: "" });
  const [stats, setStats] = useState({
    total: 0,
    under_review: 0,
    accepted: 0,
    rejected: 0,
  });
  const [recentPapers, setRecentPapers] = useState([]);
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [loading, setLoading] = useState(true);

  // =========================
  // FETCH DATA
  // =========================
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const fetchDashboard = async () => {
      try {
        setLoading(true);

        // 1. Get User Profile
        const userRes = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser({
          name: userRes.data.full_name,
          email: userRes.data.email,
          role: userRes.data.role,
          profilePicture: userRes.data.profile_picture || "",
        });

        // 2. Get Author Papers
        const papersRes = await axios.get("https://jpms-2.onrender.com/papers/my", {
          headers: { Authorization: `Bearer ${token}` },
        });

        const papers = papersRes.data || [];

        // 3. Calculate Stats
        const total = papers.length;
        
        const under_review = papers.filter((p) =>
          ["submitted", "under_review", "pending", "revise", "resubmitted"].includes(
            p.status?.toLowerCase()
          )
        ).length;

        const accepted = papers.filter(p =>
          p.status?.toLowerCase() === "accepted"
        ).length;

        const rejected = papers.filter(p =>
          p.status?.toLowerCase() === "rejected"
        ).length;

        setStats({ total, under_review, accepted, rejected });

        // 4. Get Recent Activity (Top 3)
        const recent = [...papers]
          .sort((a, b) => new Date(b.submitted_at) - new Date(a.submitted_at))
          .slice(0, 3);

        setRecentPapers(recent);

      } catch (err) {
        if (err.response?.status === 401) navigate("/login");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [navigate, token]);

  // =========================
  // HELPERS
  // =========================
  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted": return "status-green";
      case "rejected": return "status-red";
      default: return "status-orange";
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted":
        return <CheckCircle size={14} style={{ marginRight: "6px" }} />;
      case "rejected":
        return <XCircle size={14} style={{ marginRight: "6px" }} />;
      default:
        return <Clock size={14} style={{ marginRight: "6px" }} />;
    }
  };

  const getPercentage = (val) => {
    if (stats.total === 0) return 0;
    return Math.round((val / stats.total) * 100);
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };
  const firstName = (user.name || "").trim().split(" ")[0] || "Author";

  if (loading) {
    return (
      <div className="dashboard-container" style={{ textAlign: "center", marginTop: "4rem" }}>
        <Loader2 className="spin-icon" size={40} style={{ color: "var(--primary)" }} />
        <p style={{ marginTop: "1rem", color: "var(--text-muted)" }}>Loading Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">

      {/* TOP NAV */}
      <nav className="top-nav">
        <div className="logo">
          <JournalFlowLogo size={22} />
        </div>
        <div className="nav-right">
          <div
            className="user-profile"
            onClick={() => navigate("/profile")}
            style={{ cursor: "pointer" }}
            title="Update Profile"
          >
            <div className="avatar">
              {user.profilePicture ? (
                <img src={user.profilePicture} alt={user.name} className="avatar-img" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>
            <span className="user-name">{user.name}</span>
          </div>
          <div className="nav-divider"></div>
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>

      {/* MAIN CONTENT */}
      <main className="dashboard-container">

        {/* HEADER */}
        <header className="dashboard-header dashboard-hero">
          <div>
            <h1>{getGreeting()}, {firstName}!</h1>
            <p className="subtitle">Overview of your research contributions and status.</p>
          </div>
          <div className="header-actions">
            <button className="secondary-btn" onClick={() => navigate("/author-timeline")}>
              <History size={16} /> Timeline
            </button>
            <button className="primary-btn" onClick={() => navigate("/submit")}>
              <Plus size={18} /> Submit New Paper
            </button>
          </div>
        </header>

        {/* STATS GRID */}
        <section className="stats-grid">

          {/* Total */}
          <div className="stat-card blue">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><FileText size={22} /></div>
              <span className="stat-trend">Lifetime</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{stats.total}</span>
              <span className="stat-label">Total Submissions</span>
            </div>
            <div className="progress-bg">
              <div className="progress-fill" style={{ width: '100%', background: '#3b82f6' }}></div>
            </div>
          </div>

          {/* Under Review */}
          <div className="stat-card orange">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><Clock size={22} /></div>
              <span className="stat-trend">{getPercentage(stats.under_review)}% Active</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{stats.under_review}</span>
              <span className="stat-label">Under Review</span>
            </div>
            <div className="progress-bg">
              <div className="progress-fill" style={{ width: `${getPercentage(stats.under_review)}%`, background: "#f59e0b" }}></div>
            </div>
          </div>

          {/* Accepted */}
          <div className="stat-card green">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><CheckCircle size={22} /></div>
              <span className="stat-trend text-green-600">Success Rate</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{stats.accepted}</span>
              <span className="stat-label">Accepted</span>
            </div>
            <div className="progress-bg">
              <div className="progress-fill" style={{ width: `${getPercentage(stats.accepted)}%`, background: "#10b981" }}></div>
            </div>
          </div>

          {/* Rejected */}
          <div className="stat-card red">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><XCircle size={22} /></div>
              <span className="stat-trend text-red-600">Needs Revision</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{stats.rejected}</span>
              <span className="stat-label">Rejected</span>
            </div>
            <div className="progress-bg">
              <div className="progress-fill" style={{ width: `${getPercentage(stats.rejected)}%`, background: "#ef4444" }}></div>
            </div>
          </div>

        </section>

        {/* CONTENT FLEX WRAPPER (Responsive Layout) */}
        <div className="author-dashboard-grid">
          
          {/* LEFT: QUICK ACTIONS (Fixed width on desktop, full on mobile) */}
          <section className="card action-section">
            <div className="card-header">
                <div style={{ display: "flex", alignItems: 'center', gap: "8px" }}>
                    <Zap size={20} className="text-primary" fill="var(--primary)" />
                    <h3>Quick Actions</h3>
                </div>
            </div>
            <div className="action-buttons author-action-buttons">
              <button className="action-card" onClick={() => navigate("/submit")}>
                <div className="icon-box blue"><Plus size={20} /></div>
                <div className="action-text">
                  <h4>New Submission</h4>
                  <p>Start manuscript</p>
                </div>
                <ChevronRight className="arrow" size={18} />
              </button>
              
              <button className="action-card" onClick={() => navigate("/my-papers")}>
                <div className="icon-box purple"><Files size={20} /></div>
                <div className="action-text">
                  <h4>My Papers</h4>
                  <p>View paper details</p>
                </div>
                <ChevronRight className="arrow" size={18} />
              </button>

              <button className="action-card" onClick={() => navigate("/author-timeline")}>
                <div className="icon-box" style={{ background: "#ecfeff", color: "#0e7490" }}>
                  <History size={20} />
                </div>
                <div className="action-text">
                  <h4>Timeline</h4>
                  <p>View progress</p>
                </div>
                <ChevronRight className="arrow" size={18} />
              </button>

              <button className="action-card" onClick={() => navigate("/profile")}>
                <div className="icon-box" style={{ background: '#f3f4f6', color: '#4b5563' }}><User size={20} /></div>
                <div className="action-text">
                  <h4>Profile</h4>
                  <p>Update details</p>
                </div>
                <ChevronRight className="arrow" size={18} />
              </button>
            </div>
          </section>

          {/* RIGHT: RECENT ACTIVITY (Flexible width) */}
          <section className="card recent-section author-recent-section">
            <div className="card-header">
              <div style={{ display: "flex", alignItems: 'center', gap: "10px" }}>
                <Activity size={20} className="text-primary"/>
                <h3>Recent Activity</h3>
              </div>
              <button className="secondary-btn" onClick={() => navigate("/my-papers")}>
                View All
              </button>
            </div>

            {recentPapers.length === 0 ? (
              <div className="empty-state author-empty-state">
                <Sparkles size={40} style={{ color: '#cbd5e1', marginBottom: '10px' }} />
                <p>No recent activity found.</p>
                <button className="secondary-btn" style={{marginTop: '10px'}} onClick={() => navigate("/submit")}>
                  Start a Submission
                </button>
              </div>
            ) : (
              <div className="activity-list">
                {recentPapers.map(paper => (
                  <div
                    key={paper.paper_id}
                    className="activity-item"
                    onClick={() => setSelectedPaper(paper)}
                  >
                    <div className="file-icon-box">
                      <FileText size={20} />
                    </div>

                    <div className="activity-details">
                      <span className="activity-title">{paper.title}</span>
                      <div style={{ display: 'flex', gap: '10px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                         <span style={{ fontWeight: '500', color: 'var(--primary)' }}>ID: #{paper.paper_id}</span>
                         <span>•</span>
                         <span className="activity-date">
                            <Calendar size={12} style={{marginRight:'4px'}} />
                            {new Date(paper.submitted_at).toLocaleDateString()}
                         </span>
                      </div>
                    </div>

                    <span className={`status-badge ${getStatusColor(paper.status)}`}>
                      {paper.status?.replace("_", " ") || "submitted"}
                    </span>

                    <ArrowUpRight size={18} className="activity-arrow" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

      </main>

      {selectedPaper && (
        <div className="modal-overlay" onClick={() => setSelectedPaper(null)}>
          <div
            className="modal-content author-paper-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>Paper Details</h3>
                <p className="subtitle author-paper-modal-subtitle">
                  ID: #{selectedPaper.paper_id}
                </p>
              </div>
              <button className="close-btn" onClick={() => setSelectedPaper(null)}>
                <XCircle size={20} />
              </button>
            </div>

            <div className="modal-body author-paper-modal-body">
              <div className="paper-details-block">
                <label className="form-label">Title</label>
                <div className="paper-details-title">
                  {selectedPaper.title}
                </div>
              </div>

              <div className="paper-details-grid">
                <div className="paper-detail-card">
                  <label className="form-label">Submitted At</label>
                  <div className="paper-detail-value">
                    {selectedPaper.submitted_at
                      ? new Date(selectedPaper.submitted_at).toLocaleString()
                      : "N/A"}
                  </div>
                </div>

                <div className="paper-detail-card">
                  <label className="form-label">Current Status</label>
                  <div>
                    <span className={`status-badge ${getStatusColor(selectedPaper.status)}`}>
                      {getStatusIcon(selectedPaper.status)}
                      {selectedPaper.status?.replace("_", " ") || "submitted"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="paper-details-block">
                <label className="form-label">Authors</label>
                {Array.isArray(selectedPaper.submitted_authors) && selectedPaper.submitted_authors.length > 0 ? (
                  <div className="paper-authors-list">
                    {selectedPaper.submitted_authors.map((a) => (
                      <div
                        key={`paper-author-${selectedPaper.paper_id}-${a.author_order ?? a.name ?? "unknown"}`}
                        className="paper-author-row"
                      >
                        <div className="paper-author-name">
                          {(a.author_order ? `${a.author_order}. ` : "") + (a.name || "Unknown")}
                        </div>
                        {a.is_primary ? (
                          <span className="status-badge status-gray paper-author-pill">Primary</span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="paper-author-fallback">
                    <div className="paper-author-name">
                      {selectedPaper.author_name || user.name || "Unknown"}
                    </div>
                    <div className="paper-author-email">
                      {selectedPaper.author_email || user.email || "-"}
                    </div>
                  </div>
                )}
              </div>

              <div className="paper-details-block">
                <label className="form-label">Author Details</label>
                <div className="paper-details-panel">
                  <div className="paper-author-name">
                    {selectedPaper.author_name || user.name || "Unknown"}
                  </div>
                  <div className="paper-author-email">
                    {selectedPaper.author_email || user.email || "-"}
                  </div>
                </div>
              </div>

              <div className="paper-details-block">
                <label className="form-label">Abstract</label>
                <div className="paper-details-panel paper-details-abstract">
                  {selectedPaper.abstract || <span className="text-muted">No abstract available.</span>}
                </div>
              </div>

              <div className="paper-details-block">
                <label className="form-label">Keywords</label>
                <div className="paper-details-panel">
                  {selectedPaper.keywords ? (
                    <div className="keyword-tags">
                      {selectedPaper.keywords
                        .split(",")
                        .map((k) => k.trim())
                        .filter(Boolean)
                        .map((k, idx) => (
                          <span key={`${k}-${idx}`} className="keyword-tag">
                            {k}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <span className="text-muted">No keywords provided.</span>
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="secondary-btn" onClick={() => navigate("/my-papers")}>
                View All Papers
              </button>
              <button className="primary-btn" onClick={() => setSelectedPaper(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

