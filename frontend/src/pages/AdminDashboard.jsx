// Simple note: Main admin dashboard with paper queue and management actions.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import { 
  Users, 
  BarChart2, 
  FileText, 
  UserPlus, 
  CheckCircle, 
  MessageSquare,
  LogOut,
  Clock,
  Sparkles,
  Loader2,
  History,
  XCircle,
  AlertCircle,
  Info,
  Download,
  Activity
} from "lucide-react";

import AssignReviewersModal from "../components/AssignReviewersModal";
import FinalDecisionModal from "../components/FinalDecisionModal";
import ReviewerFeedbackModal from "../components/ReviewerFeedbackModal";
import DecisionHistoryModal from "../components/DecisionHistoryModal";
import JournalFlowLogo from "../components/JournalFlowLogo";

export default function AdminDashboard() {
  const [papers, setPapers] = useState([]);
  const [user, setUser] = useState({ name: "Admin" });
  
  // Modal States
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [detailsPaper, setDetailsPaper] = useState(null);
  const [aiPaper, setAiPaper] = useState(null);
  const [decisionPaper, setDecisionPaper] = useState(null);
  const [feedbackPaper, setFeedbackPaper] = useState(null);
  const [decisionHistoryPaper, setDecisionHistoryPaper] = useState(null);
  const [regeneratingId, setRegeneratingId] = useState(null);
  
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const [aiPollTick, setAiPollTick] = useState(0);

  // ================= FETCH DATA =================
  const fetchPapers = async () => {
    try {
      const res = await axios.get(
        "https://jpms-2.onrender.com/admin/papers-with-reviewers",
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setPapers(res.data);
      return res.data;
    } catch (err) {
      return [];
    }
  };

  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const initDashboard = async () => {
      try {
        setLoading(true);
        const userRes = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser({ name: userRes.data.full_name });
        await fetchPapers();
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.clear();
          navigate("/login");
        }
      } finally {
        setLoading(false);
      }
    };

    initDashboard();
  }, [token, navigate]);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const downloadReport = async (type) => {
    try {
      const res = await axios.get(
        `https://jpms-2.onrender.com/admin/reports/${type}.pdf`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob"
        }
      );

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${type}_report.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to download report.");
    }
  };

  const regenerateAiSummary = async (paperId) => {
    try {
      setRegeneratingId(paperId);
      setDetailsPaper((prev) =>
        prev && prev.paper_id === paperId
          ? { ...prev, ai_summary_status: "pending", ai_summary_error: null }
          : prev
      );
      setAiPaper((prev) =>
        prev && prev.paper_id === paperId
          ? { ...prev, ai_summary_status: "pending", ai_summary_error: null, ai_summary_bullets: [] }
          : prev
      );
      await axios.post(
        `https://jpms-2.onrender.com/admin/papers/${paperId}/ai-summary/regenerate`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setAiPollTick((v) => v + 1);
    } catch (err) {
      const detail = err.response?.data?.detail;
      alert(detail ? `Failed to regenerate AI summary: ${detail}` : "Failed to regenerate AI summary.");
    } finally {
      setRegeneratingId(null);
    }
  };

  useEffect(() => {
    const activeAiPaper = aiPaper || detailsPaper;
    if (!activeAiPaper || activeAiPaper.ai_summary_status !== "pending") return;

    let cancelled = false;
    const poll = async () => {
      const updated = await fetchPapers();
      if (cancelled) return;
      const fresh = updated.find((p) => p.paper_id === activeAiPaper.paper_id);
      if (fresh) {
        setDetailsPaper((prev) =>
          prev && prev.paper_id === fresh.paper_id ? fresh : prev
        );
        setAiPaper((prev) =>
          prev && prev.paper_id === fresh.paper_id ? fresh : prev
        );
      }
    };

    const id = setInterval(poll, 2500);
    poll();
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [aiPaper?.paper_id, aiPaper?.ai_summary_status, detailsPaper?.paper_id, detailsPaper?.ai_summary_status, aiPollTick]);

  // ================= STATS CALCULATION =================
  const totalPapers = papers.length;
  const acceptedCount = papers.filter(p => p.status?.toLowerCase() === 'accepted').length;
  const rejectedCount = papers.filter(p => p.status?.toLowerCase() === 'rejected').length;
  const decidedCount = acceptedCount + rejectedCount;
  const pendingCount = totalPapers - decidedCount;

  const getPercentage = (val) => totalPapers === 0 ? 0 : Math.round((val / totalPapers) * 100);
  const latestUpdatedPaperId = papers.reduce((latest, current) => {
    const currentTs = new Date(current?.submitted_at || current?.submitted_time || 0).getTime();
    if (Number.isNaN(currentTs)) return latest;
    if (!latest || currentTs > latest.timestamp) {
      return { paperId: current.paper_id, timestamp: currentTs };
    }
    return latest;
  }, null)?.paperId ?? null;

  // ================= UI HELPERS =================
  const getStatusValue = (status) =>
    (status?.value ?? status ?? "").toString().toLowerCase();
  const getStatusLabel = (status) =>
    getStatusValue(status).replace(/_/g, " ");

  const getStatusColor = (status) => {
    switch (getStatusValue(status)) {
      case "accepted": return "status-green";
      case "rejected": return "status-red";
      case "revise": return "status-orange";
      case "resubmitted": return "status-orange";
      default: return "status-orange";
    }
  };

  const isFinalDecided = (status) => {
    const s = getStatusValue(status);
    return s === "accepted" || s === "rejected";
  };

  const isRevisionRequested = (status) => {
    const s = getStatusValue(status);
    return s === "revise";
  };

  const isFinalDecisionSubmitted = (status) => {
    const s = getStatusValue(status);
    return s === "accepted" || s === "rejected" || s === "revise";
  };
  const getInvitationStatus = (reviewer) =>
    (reviewer?.invitation_status || "pending").toString().trim().toLowerCase();
  const getReviewerFlowLabel = (reviewer) => {
    const invitation = getInvitationStatus(reviewer);
    const review = (reviewer?.review_status || "pending").toLowerCase();

    if (invitation === "declined") return "Declined";
    if (invitation === "pending") return "Awaiting response";
    if (review === "completed") return "Review completed";
    if (review === "overdue") return "Overdue";
    return "Accepted";
  };
  const getReviewerFlowClass = (reviewer) => {
    const invitation = getInvitationStatus(reviewer);
    const review = (reviewer?.review_status || "pending").toLowerCase();

    if (invitation === "declined" || review === "overdue") return "status-red";
    if (invitation === "accepted" && review === "completed") return "status-green";
    return "status-orange";
  };
  const getAiStatusValue = (status) =>
    (status ?? "pending").toString().toLowerCase();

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
        <div>
          <div className="logo" style={{ fontSize: '1.1rem' }}>
            <JournalFlowLogo size={22} />
          </div>
        </div>

        <div className="nav-right">
          <div className="user-profile">
            <div className="avatar">{user.name.charAt(0).toUpperCase()}</div>
            <span style={{ fontWeight: '500' }}>{user.name}</span>
          </div>
          <div className="nav-divider"></div>
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-container">

        {/* HEADER */}
        <header className="dashboard-header dashboard-hero">
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <h1>Admin Dashboard</h1>
            <p className="subtitle">Manage submissions, reviewer flow, and editorial decisions.</p>
          </div>
          <div className="header-actions">
            <button className="secondary-btn" onClick={() => navigate("/admin-users")}>
              <Users size={18} /> Users
            </button>
            <button className="secondary-btn" onClick={() => navigate("/admin-users?view=workload#reviewer-workload")}>
              <Activity size={18} /> Reviewer Workload
            </button>
            <button className="secondary-btn" onClick={() => navigate("/admin-analytics")}>
              <BarChart2 size={18} /> Analytics
            </button>
            <button className="secondary-btn" onClick={() => downloadReport("submissions")}>
              <Download size={18} /> Submissions Report
            </button>
            <button className="secondary-btn" onClick={() => downloadReport("reviews")}>
              <Download size={18} /> Reviews Report
            </button>
          </div>
        </header>

        {/* STATS GRID */}
        <section className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
          <div className="stat-card blue">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><FileText size={22} /></div>
              <span className="stat-trend">Total</span>
            </div>
            <div className="stat-middle"><span className="stat-value">{totalPapers}</span><span className="stat-label">Submissions</span></div>
            <div className="progress-bg"><div className="progress-fill" style={{ width: '100%', background: '#3b82f6' }}></div></div>
          </div>
          <div className="stat-card orange">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><Clock size={22} /></div>
              <span className="stat-trend">{getPercentage(pendingCount)}% Active</span>
            </div>
            <div className="stat-middle"><span className="stat-value">{pendingCount}</span><span className="stat-label">Pending Decision</span></div>
            <div className="progress-bg"><div className="progress-fill" style={{ width: `${getPercentage(pendingCount)}%`, background: '#f59e0b' }}></div></div>
          </div>
          <div className="stat-card green">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><CheckCircle size={22} /></div>
              <span className="stat-trend text-green-600">Approved</span>
            </div>
            <div className="stat-middle"><span className="stat-value">{acceptedCount}</span><span className="stat-label">Accepted</span></div>
            <div className="progress-bg"><div className="progress-fill" style={{ width: `${getPercentage(acceptedCount)}%`, background: '#10b981' }}></div></div>
          </div>
          <div className="stat-card red">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><XCircle size={22} /></div>
              <span className="stat-trend text-red-600">Declined</span>
            </div>
            <div className="stat-middle"><span className="stat-value">{rejectedCount}</span><span className="stat-label">Rejected</span></div>
            <div className="progress-bg"><div className="progress-fill" style={{ width: `${getPercentage(rejectedCount)}%`, background: '#ef4444' }}></div></div>
          </div>
        </section>

        {/* TABLE */}
        <div className="card table-card">
          <div className="card-header">
            <h3>Recent Submissions</h3>
          </div>

          {papers.length === 0 ? (
            <div className="empty-state">
              <Sparkles size={40} style={{ color: '#cbd5e1', marginBottom: '10px' }} />
              <p>No papers found.</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th style={{ width: "35%" }}>Paper Title</th>
                    <th style={{ width: "15%" }}>Status</th>
                    <th style={{ width: "25%" }}>Reviewers</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {papers.map((paper) => {
                    // 1. Is Paper Already Finalized?
                    const decided = isFinalDecided(paper.status);
                    const reviseRequested = isRevisionRequested(paper.status);
                    const recentlyUploaded = paper.paper_id === latestUpdatedPaperId;
                    
                    // 2. Get Reviewers Array Safely
                    const reviewers = Array.isArray(paper.reviewers) ? paper.reviewers : [];
                    const hasReviewers = reviewers.length > 0;

                    const waitingInvitations = reviewers.some(r =>
                      getInvitationStatus(r) === "pending"
                    );
                    const acceptedReviewers = reviewers.filter(r =>
                      getInvitationStatus(r) === "accepted"
                    );
                    const hasCompletedReview = acceptedReviewers.some(r =>
                      (r.review_status || '').toLowerCase() === 'completed'
                    );
                    const pendingReviews = acceptedReviewers.some(r =>
                      (r.review_status || '').toLowerCase() !== 'completed'
                    );
                    
                    // 4. Logic: wait for accepted reviewers to finish and pending invitations to resolve.
                    const showFinalDecisionButton = hasCompletedReview && !pendingReviews && !waitingInvitations && !decided && !reviseRequested;

                    // 5. Tooltip for clarity
                    let buttonTitle = "Make Final Decision";
                    if (decided) buttonTitle = "Decision already recorded";
                    else if (reviseRequested) buttonTitle = "Revision requested; awaiting resubmission";
                    else if (waitingInvitations) buttonTitle = "Waiting for reviewer invitation responses";
                    else if (hasReviewers && pendingReviews) buttonTitle = "Waiting for reviewers to complete feedback";

                    return (
                      <tr key={paper.paper_id}>
                        <td>
                          <div className="cell-content title-wrapper">
                            <div className="file-icon-sm"><FileText size={18} /></div>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                              <span style={{ fontWeight: 600 }}>{paper.title}</span>
                              {recentlyUploaded && (
                                <span className="status-badge status-green">New</span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className={`status-badge ${getStatusColor(paper.status)}`}>
                            {getStatusLabel(paper.status)}
                          </span>
                        </td>

                        <td>
                          {!hasReviewers ? (
                            <span style={{ color: "var(--text-muted)", fontSize: '0.85rem', fontStyle: 'italic' }}>Unassigned</span>
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              {reviewers.map(r => (
                                <div key={r.user_id} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', flexWrap: "wrap" }}>
                                  <div
                                    className={`status-dot ${(r.review_status || '').toLowerCase() === 'completed' ? 'accepted' : 'pending'}`}
                                    title={getReviewerFlowLabel(r)}
                                  />
                                  <span>{r.full_name}</span>
                                  <span className={`status-badge ${getReviewerFlowClass(r)}`} style={{ fontSize: "0.7rem", padding: "2px 6px" }}>
                                    {getReviewerFlowLabel(r)}
                                  </span>
                                  {getInvitationStatus(r) === "declined" && r.decline_reason && (
                                    <span style={{ color: "var(--text-muted)", fontSize: "0.75rem" }}>
                                      Reason: {r.decline_reason}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </td>

                        <td>
                          <div className="cell-content actions-wrapper">

                            {/* Paper Details */}
                            <button
                              className="action-icon-btn"
                              title="View Paper Details"
                              onClick={() => {
                                setAiPaper(null);
                                setDetailsPaper(paper);
                              }}
                            >
                              <Info size={18} />
                            </button>

                            {/* AI Summarize */}
                            <button
                              className="action-icon-btn"
                              title="AI Summarize"
                              onClick={() => {
                                setDetailsPaper(null);
                                setAiPaper(paper);
                                regenerateAiSummary(paper.paper_id);
                              }}
                              disabled={regeneratingId === paper.paper_id}
                              style={{ opacity: regeneratingId === paper.paper_id ? 0.5 : 1 }}
                            >
                              <Sparkles size={18} />
                            </button>

                            {/* Assign Reviewers */}
                            {!decided && !reviseRequested && (
                              <button
                                className="action-icon-btn"
                                title={hasReviewers ? "Manage Reviewers" : "Assign Reviewers"}
                                onClick={() => setSelectedPaper(paper)}
                              >
                                <UserPlus size={18} />
                              </button>
                            )}

                            {/* Reviewer Feedback */}
                            <button
                              className="action-icon-btn"
                              title="View Feedback"
                              onClick={() => setFeedbackPaper(paper)}
                            >
                              <MessageSquare size={18} />
                            </button>

                            {/* Decision History */}
                            {isFinalDecisionSubmitted(paper.status) && (
                              <button
                                className="action-icon-btn"
                                title="View Decision History"
                                onClick={() => setDecisionHistoryPaper(paper)}
                              >
                                <History size={18} />
                              </button>
                            )}

                            {/* Final Decision Button */}
                            {showFinalDecisionButton && (
                              <button
                                className="primary-btn"
                                title={buttonTitle}
                                onClick={() => setDecisionPaper(paper)}
                                style={{
                                  padding: '6px 12px',
                                  fontSize: '0.8rem'
                                }}
                              >
                                <CheckCircle size={14} /> Decision
                              </button>
                            )}

                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* MODALS */}
      {selectedPaper && (
        <AssignReviewersModal
          paper={selectedPaper}
          onClose={() => setSelectedPaper(null)}
          refreshPapers={fetchPapers}
        />
      )}

      {decisionPaper && (
        <FinalDecisionModal
          paper={decisionPaper}
          onClose={() => setDecisionPaper(null)}
          refreshPapers={fetchPapers}
        />
      )}

      {feedbackPaper && (
        <ReviewerFeedbackModal
          paper={feedbackPaper}
          onClose={() => setFeedbackPaper(null)}
        />
      )}

      {decisionHistoryPaper && (
        <DecisionHistoryModal
          paper={decisionHistoryPaper}
          onClose={() => setDecisionHistoryPaper(null)}
        />
      )}

      {detailsPaper && (
        <div className="modal-overlay" onClick={() => setDetailsPaper(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "620px" }}
          >
            <div className="modal-header">
              <div>
                <h3>Paper Details</h3>
                <p className="subtitle" style={{ margin: 0, fontSize: "0.85rem" }}>
                  ID: #{detailsPaper.paper_id}
                </p>
              </div>
              <button className="close-btn" onClick={() => setDetailsPaper(null)}>
                <XCircle size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Paper Name</label>
                <div style={{ fontWeight: 600, fontSize: "1rem" }}>{detailsPaper.title}</div>
              </div>

              <div className="form-group">
                <label className="form-label">Submitted Authors</label>
                {Array.isArray(detailsPaper.submitted_authors) && detailsPaper.submitted_authors.length > 0 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {detailsPaper.submitted_authors.map((a) => (
                      <div
                        key={`submitted-author-${detailsPaper.paper_id}-${a.author_order}`}
                        style={{
                          padding: "10px 12px",
                          background: "#f8fafc",
                          borderRadius: "8px",
                          border: "1px solid var(--border)",
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "12px",
                        }}
                      >
                        <span style={{ fontSize: "0.95rem", color: "var(--text-main)" }}>
                          {a.author_order}. {a.name}
                        </span>
                        {a.is_primary && (
                          <span className="status-badge status-green">Primary</span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: "0.95rem", color: "var(--text-main)" }}>
                      {detailsPaper.author_name || "Unknown"}
                    </div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                      {detailsPaper.author_email || "-"}
                    </div>
                  </>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Keywords</label>
                <div className="admin-paper-keywords-panel" style={{ padding: "12px 15px", background: "#f8fafc", borderRadius: "8px", border: "1px solid var(--border)" }}>
                  {detailsPaper.keywords ? (
                    <div className="keyword-tags admin-paper-keywords">
                      {detailsPaper.keywords
                        .split(",")
                        .map(k => k.trim())
                        .filter(Boolean)
                        .map((k, idx) => (
                          <span key={`${k}-${idx}`} className="keyword-tag">{k}</span>
                        ))}
                    </div>
                  ) : (
                    <span className="text-muted">No keywords provided.</span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Abstract</label>
                <div style={{ padding: "12px 15px", background: "#f8fafc", borderRadius: "8px", border: "1px solid var(--border)", fontSize: "0.9rem", lineHeight: "1.6", color: "var(--text-main)" }}>
                  {detailsPaper.abstract || <span className="text-muted">No abstract available.</span>}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Submitted At</label>
                <div style={{ fontSize: "0.9rem", color: "var(--text-main)" }}>
                  {detailsPaper.submitted_at
                    ? new Date(detailsPaper.submitted_at).toLocaleString()
                    : "N/A"}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="secondary-btn" onClick={() => setDetailsPaper(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {aiPaper && (
        <div className="modal-overlay" onClick={() => setAiPaper(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: "620px" }}
          >
            <div className="modal-header">
              <div>
                <h3>AI Summary</h3>
                <p className="subtitle" style={{ margin: 0, fontSize: "0.85rem" }}>
                  ID: #{aiPaper.paper_id}
                </p>
              </div>
              <button className="close-btn" onClick={() => setAiPaper(null)}>
                <XCircle size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">AI Quick Read</label>
                <div className="ai-quick-read-card">
                  <div className="ai-quick-read-header">
                    <div className={`ai-status-pill ${getAiStatusValue(aiPaper.ai_summary_status)}`}>
                      {getAiStatusValue(aiPaper.ai_summary_status)}
                    </div>
                    <button
                      className="secondary-btn"
                      onClick={() => regenerateAiSummary(aiPaper.paper_id)}
                      disabled={regeneratingId === aiPaper.paper_id}
                      style={{ padding: "6px 10px", fontSize: "0.8rem" }}
                    >
                      {regeneratingId === aiPaper.paper_id ? "Regenerating..." : "Regenerate"}
                    </button>
                  </div>

                  {Array.isArray(aiPaper.ai_summary_bullets) && aiPaper.ai_summary_bullets.length > 0 ? (
                    <ul className="ai-bullets">
                      {aiPaper.ai_summary_bullets.map((b, i) => (
                        <li key={`${aiPaper.paper_id}-ai-${i}`}>{b}</li>
                      ))}
                    </ul>
                  ) : aiPaper.ai_summary_status === "error" ? (
                    <div className="ai-error">
                      {aiPaper.ai_summary_error || "AI summary failed."}
                    </div>
                  ) : (
                    <div className="ai-empty">
                      {aiPaper.ai_summary_status === "pending" ? "Generating summary..." : "No summary available."}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="secondary-btn" onClick={() => setAiPaper(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

