// Simple note: Reviewer dashboard with assigned papers and review progress.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  FileText,
  Download,
  CheckCircle,
  Clock,
  X,
  Send,
  Loader2,
  AlertCircle,
  LogOut,
  Sparkles,
  PenTool,
  History,
  Eye, 
  Edit3,
  Info, 
  Star,
  AlertTriangle,
  User
} from "lucide-react";
import JournalFlowLogo from "../components/JournalFlowLogo";

export default function ReviewerDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  // =========================
  // STATE: dashboard data, modal visibility, and form inputs.
  // =========================
  const [papers, setPapers] = useState([]);
  const [reviewHistory, setReviewHistory] = useState([]);
  
  // Modals
  const [selectedPaper, setSelectedPaper] = useState(null); 
  const [paperDetails, setPaperDetails] = useState(null);   
  const [showHistory, setShowHistory] = useState(false);
  const [declinePaper, setDeclinePaper] = useState(null);
  const [declineReason, setDeclineReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  const [user, setUser] = useState({ name: "Reviewer", profilePicture: "" });
  const [notification, setNotification] = useState({ type: "", message: "" });

  // Form
  const [comments, setComments] = useState("");
  const [recommendation, setRecommendation] = useState("");
  const [scores, setScores] = useState({
    originality: 3,
    technical_quality: 3,
    clarity: 3,
    relevance: 3,
    contribution: 3,
  });

  // =========================
  // HELPERS: notification, date, and formatting utilities.
  // =========================
  const showNotification = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification({ type: "", message: "" }), 4000);
  };

  const isOverdue = (deadline) => {
    if (!deadline) return false;
    const today = new Date();
    today.setHours(0,0,0,0);
    const target = new Date(deadline);
    return target < today;
  };

  const getDaysLeft = (deadline) => {
    if (!deadline) return null;
    const today = new Date();
    const end = new Date(deadline);
    // Negative value indicates the review is past due.
    const diffTime = end - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  const resetForm = () => {
    setComments("");
    setRecommendation("");
    setScores({
      originality: 3,
      technical_quality: 3,
      clarity: 3,
      relevance: 3,
      contribution: 3,
    });
  };

  const getPercentage = (val, total) => total === 0 ? 0 : Math.round((val / total) * 100);
  const getDeadlineClass = (isCompleted, overdue, daysLeft) => {
    if (isCompleted) return "reviewer-deadline done";
    if (overdue) return "reviewer-deadline overdue";
    if (daysLeft !== null && daysLeft < 3) return "reviewer-deadline soon";
    return "reviewer-deadline normal";
  };
  const getInvitationStatus = (paper) =>
    (paper?.invitation_status || "pending").toString().trim().toLowerCase();
  const canAccessReview = (paper) => getInvitationStatus(paper) === "accepted";

  const loadAssignedPapers = async () => {
    const paperRes = await axios.get(
      "https://jpms-2.onrender.com/reviewer/assigned-papers",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    setPapers(paperRes.data);
    return paperRes.data;
  };

  // =========================
  // DATA FETCHING: reviewer profile and assigned manuscripts.
  // =========================
  useEffect(() => {
    if (!token) {
      navigate("/login");
      return;
    }

    const fetchDashboard = async () => {
      try {
        setLoading(true);
        const userRes = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setUser({
          name: userRes.data.full_name,
          profilePicture: userRes.data.profile_picture || "",
        });

        await loadAssignedPapers();
      } catch (err) {
        if (err.response?.status === 401) navigate("/login");
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [token, navigate]);

  // =========================
  // ACTIONS: session/logout, manuscript access, and review lifecycle.
  // =========================
  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const respondToInvitation = async (paper, decision, reason = "") => {
    try {
      await axios.post(
        `https://jpms-2.onrender.com/reviewer/assignments/${paper.paper_id}/respond`,
        { decision, reason: reason.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showNotification(
        "success",
        decision === "accept" ? "Invitation accepted." : "Invitation declined."
      );
      setDeclinePaper(null);
      setDeclineReason("");
      await loadAssignedPapers();
    } catch (err) {
      showNotification("error", err.response?.data?.detail || "Could not update invitation");
    }
  };

  const openDeclineModal = (paper) => {
    setDeclinePaper(paper);
    setDeclineReason("");
  };

  // 📥 Download PDF
  // Download manuscript PDF to the reviewer device.
  const downloadPaper = async (paperId, title) => {
    try {
      showNotification("info", "Downloading...");
      const res = await axios.get(
        `https://jpms-2.onrender.com/reviewer/download-paper/${paperId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        }
      );
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${title.replace(/\s+/g, "_")}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      showNotification("error", "Download failed");
    }
  };

  // 📄 View PDF in New Tab
  // Open manuscript PDF in a new tab for reading.
  const viewPaperPdf = async (paperId) => {
    try {
      showNotification("info", "Opening PDF...");
      const res = await axios.get(
        `https://jpms-2.onrender.com/reviewer/download-paper/${paperId}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: "blob",
        }
      );
      const file = new Blob([res.data], { type: "application/pdf" });
      const fileURL = URL.createObjectURL(file);
      window.open(fileURL, "_blank");
    } catch {
      showNotification("error", "Unable to open PDF");
    }
  };

  const handleReviewClick = async (paper) => {
    if (!canAccessReview(paper)) {
      showNotification("error", "Accept the invitation before reviewing this manuscript.");
      return;
    }

    // Completed reviews are preloaded to allow editing or read-only viewing.
    if (paper.review_status === "completed") {
        try {
            const res = await axios.get(
                `https://jpms-2.onrender.com/reviewer/my-review/${paper.paper_id}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const reviewData = res.data;
            setComments(reviewData.comments);
            setRecommendation(reviewData.recommendation);
            setScores(reviewData.scores);
        } catch {
            showNotification("error", "Could not load review.");
            return; 
        }
    } else {
        resetForm();
    }
    setSelectedPaper(paper);
  };

  const loadReviewHistory = async () => {
    try {
      const res = await axios.get(
        "https://jpms-2.onrender.com/reviewer/review-history",
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setReviewHistory(res.data);
      setShowHistory(true);
    } catch {
        showNotification("error", "Failed to load history");
    }
  };

  const submitReview = async () => {
    if (selectedPaper && isOverdue(selectedPaper.deadline)) {
      showNotification("error", "Deadline passed. Review submission closed.");
      return;
    }

    if (!comments || !recommendation) {
      showNotification("error", "Fields required");
      return;
    }

    // Keep aggregate score aligned with backend expectations.
    const total_score = Object.values(scores).reduce((a, b) => a + Number(b), 0);

    setSubmitting(true);
    try {
      await axios.post(
        "https://jpms-2.onrender.com/reviewer/submit-review",
        {
          paper_id: selectedPaper.paper_id,
          comments,
          recommendation,
          scores,
          total_score,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      showNotification("success", "Review submitted!");
      setSelectedPaper(null);
      resetForm();

      await loadAssignedPapers();
    } catch (err) {
        showNotification("error", err.response?.data?.detail || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  // =========================
  // STATS CALCULATION for top dashboard cards.
  // =========================
  const totalAssigned = papers.length;
  const invitationCount = papers.filter(p => getInvitationStatus(p) === "pending").length;
  const activePapers = papers.filter(p => getInvitationStatus(p) === "accepted");
  const completedCount = activePapers.filter(p => p.review_status === "completed").length;
  const overdueCount = activePapers.filter(p => p.review_status !== "completed" && isOverdue(p.deadline)).length;
  const pendingCount = activePapers.filter(p => p.review_status !== "completed" && !isOverdue(p.deadline)).length;

  // =========================
  // LOCAL COMPONENTS used only in this page.
  // =========================
  const RatingInput = ({ label, name, value, onChange, disabled }) => (
    <div style={{ marginBottom: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '5px' }}>
        <label style={{ fontSize: '0.85rem', fontWeight: '600' }}>{label}</label>
        <span style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 'bold' }}>{value}/5</span>
      </div>
      <div style={{ display: 'flex', gap: '4px' }}>
        {[1, 2, 3, 4, 5].map((num) => (
          <button
            key={num}
            type="button"
            disabled={disabled}
            onClick={() => !disabled && onChange(name, num)}
            className={`rating-btn ${value >= num ? 'active' : ''}`}
            style={{ 
              background: 'none', border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
              color: value >= num ? '#eab308' : '#e2e8f0', transition: 'transform 0.1s'
            }}
          >
            <Star fill={value >= num ? "currentColor" : "none"} size={20} />
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="dashboard-layout">

      {/* TOP NAV */}
      <nav className="top-nav">
        <div>
          <div className="logo" style={{ fontWeight: '700', fontSize: '1.1rem', color: '#1e293b' }}>
            <JournalFlowLogo size={22} />
          </div>
        </div>
        <div className="nav-right">
          <div className="user-profile">
            <div className="avatar">
              {user.profilePicture ? (
                <img src={user.profilePicture} alt={user.name} className="avatar-img" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>
            <span style={{ fontWeight: '500', fontSize: '0.9rem' }}>{user.name}</span>
          </div>
          <div className="nav-divider"></div>
          <button className="secondary-btn" onClick={() => navigate("/profile")}>
            <User size={16} /> <span>Manage Profile</span>
          </button>
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={16} /> <span>Logout</span>
          </button>
        </div>
      </nav>

      <main className="dashboard-container">
        {/* HEADER */}
        <header className="dashboard-header dashboard-hero reviewer-dashboard-hero">
          <div>
            <h1>Reviewer Dashboard</h1>
            <p className="subtitle">Manage assigned manuscripts and evaluations.</p>
          </div>
          <div className="header-actions">
            <button className="secondary-btn" onClick={loadReviewHistory}>
               <History size={18} /> Past Reviews
            </button>
          </div>
        </header>

        {/* STATS GRID */}
        <section className="stats-grid reviewer-stats-grid">
          
          <div className="stat-card blue">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><FileText size={22} /></div>
              <span className="stat-trend">{pendingCount} Active</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{totalAssigned}</span>
              <span className="stat-label">Assigned</span>
            </div>
            <div className="progress-bg"><div className="progress-fill" style={{width: '100%', background: '#3b82f6'}}></div></div>
          </div>

          <div className="stat-card orange">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><Clock size={22} /></div>
              <span className="stat-trend">Awaiting Response</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{invitationCount}</span>
              <span className="stat-label">Invitations</span>
            </div>
            <div className="progress-bg"><div className="progress-fill" style={{width: `${getPercentage(invitationCount, totalAssigned)}%`, background: '#f59e0b'}}></div></div>
          </div>

          <div className="stat-card red">
            <div className="stat-top">
              <div className="stat-icon-wrapper reviewer-alert-icon">
                <AlertTriangle size={22} />
              </div>
              <span className="stat-trend reviewer-alert-trend">Action Required</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value reviewer-alert-value">{overdueCount}</span>
              <span className="stat-label">Overdue</span>
            </div>
            <div className="progress-bg">
                <div className="progress-fill" style={{width: `${getPercentage(overdueCount, totalAssigned)}%`, background: '#dc2626'}}></div>
            </div>
          </div>

          <div className="stat-card green">
            <div className="stat-top">
              <div className="stat-icon-wrapper"><CheckCircle size={22} /></div>
              <span className="stat-trend text-green-600">Done</span>
            </div>
            <div className="stat-middle">
              <span className="stat-value">{completedCount}</span>
              <span className="stat-label">Completed</span>
            </div>
            <div className="progress-bg"><div className="progress-fill" style={{width: `${getPercentage(completedCount, totalAssigned)}%`, background: '#10b981'}}></div></div>
          </div>

        </section>

        {/* NOTIFICATION */}
        {notification.message && (
          <div className={`toast-notification ${notification.type}`}>
            {notification.type === "error" ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
            <span>{notification.message}</span>
          </div>
        )}

        {/* TABLE */}
        {loading ? (
          <div className="empty-state"><Loader2 className="spin-icon" size={40} /><p>Loading...</p></div>
        ) : (
          <div className="card table-card">
            <div className="card-header">
              <div>
                <h3>Assigned Manuscripts</h3>
                <p className="table-meta">Track deadlines and submit high-quality reviews.</p>
              </div>
            </div>
            {papers.length === 0 ? (
              <div className="empty-state"><Sparkles size={40} style={{ margin: "0 auto 10px", color: "#cbd5e1" }} /><p>All caught up!</p></div>
            ) : (
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: "40%" }}>Paper Details</th>
                      <th style={{ width: "15%" }}>Status</th>
                      <th style={{ width: "15%" }}>Deadline</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {papers.map((paper) => {
                      const isCompleted = (paper.review_status || "").toLowerCase() === "completed";
                      const invitationStatus = getInvitationStatus(paper);
                      const invitationPending = invitationStatus === "pending";
                      const invitationDeclined = invitationStatus === "declined";
                      const acceptedInvitation = invitationStatus === "accepted";
                      const daysLeft = getDaysLeft(paper.deadline);
                      const overdue = acceptedInvitation && !isCompleted && isOverdue(paper.deadline);
                      const dueDate = paper.deadline ? new Date(paper.deadline).toLocaleDateString() : null;
                      let deadlineText = "-";
                      if (invitationPending) {
                        deadlineText = "Respond first";
                      } else if (invitationDeclined) {
                        deadlineText = "Declined";
                      } else if (isCompleted) {
                        deadlineText = dueDate ? `${dueDate} (Completed)` : "Completed";
                      } else if (dueDate) {
                        deadlineText = overdue ? `${dueDate} (Late)` : `${dueDate} (${daysLeft} days)`;
                      }
                      
                      return (
                        <tr key={paper.paper_id}>
                          <td>
                            <div className="cell-content title-wrapper">
                              <div className="file-icon-sm"><FileText size={16} /></div>
                              <div>
                                <div className="truncate-text reviewer-paper-title">{paper.title}</div>
                                <div className="reviewer-paper-ref">Ref: #{paper.paper_id}</div>
                              </div>
                            </div>
                          </td>
                          <td>
                            {invitationPending ? (
                              <span className="status-badge status-orange"><Clock size={12} style={{ marginRight: '4px' }} /> Invitation</span>
                            ) : invitationDeclined ? (
                              <span className="status-badge status-red"><X size={12} style={{ marginRight: '4px' }} /> Declined</span>
                            ) : paper.review_status === "completed" ? (
                              <span className="status-badge status-green"><CheckCircle size={12} style={{ marginRight: '4px' }} /> Completed</span>
                            ) : overdue ? (
                              <span className="status-badge status-red"><AlertCircle size={12} style={{ marginRight: '4px' }} /> Overdue</span>
                            ) : (
                              <span className="status-badge status-orange"><Clock size={12} style={{ marginRight: '4px' }} /> Active</span>
                            )}
                          </td>
                          <td>
                            <span className={getDeadlineClass(isCompleted, overdue, daysLeft)}>
                              {deadlineText}
                            </span>
                          </td>
                          <td>
                            <div className="cell-content actions-wrapper">
                              <button onClick={() => setPaperDetails(paper)} className="action-icon-btn" title="View Details">
                                <Info size={18} />
                              </button>

                              {/* VIEW PDF */}
                              <button
                                onClick={() => acceptedInvitation && viewPaperPdf(paper.paper_id)}
                                className="action-icon-btn"
                                title={acceptedInvitation ? "View PDF" : "Accept invitation to view PDF"}
                                disabled={!acceptedInvitation}
                                style={{ opacity: acceptedInvitation ? 1 : 0.45 }}
                              >
                                <Eye size={18} /> 
                              </button>

                              {/* DOWNLOAD PDF (Table) */}
                              <button
                                onClick={() => acceptedInvitation && downloadPaper(paper.paper_id, paper.title)}
                                className="action-icon-btn"
                                title={acceptedInvitation ? "Download PDF" : "Accept invitation to download PDF"}
                                disabled={!acceptedInvitation}
                                style={{ opacity: acceptedInvitation ? 1 : 0.45 }}
                              >
                                <Download size={18} />
                              </button>

                              {/* INVITATION / REVIEW BUTTONS */}
                              {invitationPending ? (
                                <>
                                  <button onClick={() => respondToInvitation(paper, "accept")} className="primary-btn reviewer-mini-btn" title="Accept Review">
                                    <CheckCircle size={14} /> Accept
                                  </button>
                                  <button onClick={() => openDeclineModal(paper)} className="secondary-btn reviewer-mini-btn" title="Decline Review">
                                    <X size={14} /> Decline
                                  </button>
                                </>
                              ) : invitationDeclined ? (
                                <button className="secondary-btn reviewer-mini-btn" disabled title={paper.decline_reason || "Declined"}>
                                  <X size={14} /> Declined
                                </button>
                              ) : paper.review_status === "completed" ? (
                                overdue ? (
                                  <button onClick={() => handleReviewClick(paper)} className="secondary-btn reviewer-mini-btn" title="View Review">
                                    <Eye size={14} /> View
                                  </button>
                                ) : (
                                  <button onClick={() => handleReviewClick(paper)} className="primary-btn reviewer-mini-btn" title="Edit Review">
                                    <Edit3 size={14} /> Edit
                                  </button>
                                )
                              ) : (
                                <button
                                  onClick={() => !overdue && handleReviewClick(paper)}
                                  className={`${overdue ? "secondary-btn" : "primary-btn"} reviewer-mini-btn`}
                                  disabled={overdue}
                                  title={overdue ? "Deadline passed. Review locked." : "Start Review"}
                                >
                                  <PenTool size={14} /> {overdue ? "Locked" : "Review"}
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
        )}
      </main>

      {/* MODALS */}

      {/* Decline Invitation Modal */}
      {declinePaper && (
        <div className="modal-overlay" onClick={() => setDeclinePaper(null)}>
          <div className="modal-content reviewer-decline-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Decline Review Invitation</h3>
                <p className="subtitle">{declinePaper.title}</p>
              </div>
              <button className="close-btn" onClick={() => setDeclinePaper(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="decline-review-panel">
                <AlertTriangle size={22} />
                <div>
                  <strong>Let the admin know why you cannot review this manuscript.</strong>
                  <p>This is optional, but it helps them assign the paper faster.</p>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Reason</label>
                <textarea
                  className="form-input reviewer-decline-textarea"
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Example: I am unavailable this week, this is outside my expertise, or I have a conflict of interest."
                  autoFocus
                />
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="secondary-btn"
                onClick={() => {
                  setDeclinePaper(null);
                  setDeclineReason("");
                }}
              >
                Cancel
              </button>
              <button
                className="primary-btn reviewer-decline-submit"
                onClick={() => respondToInvitation(declinePaper, "decline", declineReason)}
              >
                <X size={16} /> Decline Invitation
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 1. Paper Details Modal */}
      {paperDetails && (
        <div className="modal-overlay" onClick={() => setPaperDetails(null)}>
          <div className="modal-content author-paper-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div><h3>Paper Details</h3><p className="subtitle">#{paperDetails.paper_id}</p></div>
              <button className="close-btn" onClick={() => setPaperDetails(null)}><X size={20}/></button>
            </div>
            <div className="modal-body author-paper-modal-body">
              <div className="paper-details-block"><label className="form-label">Title</label><div className="paper-details-title">{paperDetails.title}</div></div>
              <div className="paper-details-block">
                <label className="form-label">Keywords</label>
                <div className="paper-details-panel">
                  {paperDetails.keywords ? (
                    <div className="keyword-tags">
                      {paperDetails.keywords
                        .split(",")
                        .map((k) => k.trim())
                        .filter(Boolean)
                        .map((k, i) => (
                          <span key={i} className="keyword-tag">{k}</span>
                        ))}
                    </div>
                  ) : <span className="text-muted">No keywords</span>}
                </div>
              </div>
              <div className="paper-details-block"><label className="form-label">Abstract</label><div className="paper-details-panel paper-details-abstract">{paperDetails.abstract || "No abstract."}</div></div>
            </div>
            <div className="modal-footer"><button className="secondary-btn" onClick={() => setPaperDetails(null)}>Close</button></div>
          </div>
        </div>
      )}

      {/* 2. Review Submission Modal (includes quick View/Download actions) */}
      {selectedPaper && (
        <div className="modal-overlay" onClick={() => setSelectedPaper(null)}>
          <div className="modal-content submit-review-modal reviewer-submit-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>{selectedPaper.review_status === 'completed' ? 'Edit Review' : 'Submit Review'}</h3>
                <p className="subtitle">{selectedPaper.title}</p>
              </div>
              
              {/* Keep paper access actions in the header to reduce context switching. */}
              <div className="reviewer-submit-header-actions">
                 <button className="secondary-btn" onClick={() => viewPaperPdf(selectedPaper.paper_id)} title="View PDF">
                    <Eye size={16}/> View
                 </button>
                 <button className="secondary-btn" onClick={() => downloadPaper(selectedPaper.paper_id, selectedPaper.title)} title="Download PDF">
                    <Download size={16}/> Download
                 </button>
                 <button className="close-btn" onClick={() => setSelectedPaper(null)}><X size={20} /></button>
              </div>

            </div>
            
            <div className="modal-body submit-review-body">
              {isOverdue(selectedPaper.deadline) && (
                <div className="alert-box status-red" style={{marginBottom: '1rem', padding: '10px', display: 'flex', gap: '10px'}}>
                  <AlertTriangle size={20} />
                  <span><b>Deadline Passed:</b> Review is locked and cannot be submitted or edited.</span>
                </div>
              )}

              <div className="submit-review-grid">
                <div className="submit-review-criteria-panel">
                  <h4 className="submit-review-section-title">Evaluation Criteria</h4>
                  {[{ key: "originality", label: "Originality" }, { key: "technical_quality", label: "Technical Quality" }, { key: "clarity", label: "Clarity" }, { key: "relevance", label: "Relevance" }, { key: "contribution", label: "Contribution" }].map((q) => (
                    <RatingInput key={q.key} label={q.label} name={q.key} value={scores[q.key]} onChange={(name, val) => setScores(prev => ({ ...prev, [name]: val }))} disabled={isOverdue(selectedPaper.deadline)} />
                  ))}
                </div>
                <div className="submit-review-comments-panel">
                  <h4 className="submit-review-section-title">Verdict & Comments</h4>
                  <div className="form-group"><label className="form-label">Detailed Feedback</label><textarea placeholder="Provide constructive feedback..." className="form-input reviewer-comments-box" value={comments} onChange={(e) => setComments(e.target.value)} disabled={isOverdue(selectedPaper.deadline)} /></div>
                  <div className="form-group"><label className="form-label">Final Recommendation</label><select className="form-input" value={recommendation} onChange={(e) => setRecommendation(e.target.value)} disabled={isOverdue(selectedPaper.deadline)}><option value="" disabled>Select decision...</option><option value="accept">✅ Accept</option><option value="revise">⚠️ Revise</option><option value="reject">❌ Reject</option></select></div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button className="secondary-btn" onClick={() => setSelectedPaper(null)}>Cancel</button>
              <button onClick={submitReview} disabled={submitting || isOverdue(selectedPaper.deadline)} className="primary-btn">
                {submitting ? <Loader2 className="spin-icon" size={16} /> : <Send size={16} />} 
                {isOverdue(selectedPaper.deadline) ? 'Locked' : (selectedPaper.review_status === 'completed' ? 'Update Review' : 'Submit Evaluation')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. History Modal */}
      {showHistory && (
        <div className="modal-overlay" onClick={() => setShowHistory(false)}>
            <div className="modal-content reviewer-history-modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header"><h3>Review History</h3><button className="close-btn" onClick={() => setShowHistory(false)}><X size={20}/></button></div>
                <div className="modal-body reviewer-history-body">
                    {reviewHistory.length === 0 ? <p className="reviewer-history-empty">No past reviews found.</p> : (
                        <ul className="reviewer-history-list">
                            {reviewHistory.map(r => (
                                <li key={r.paper_id} className="reviewer-history-item">
                                    <div className="reviewer-history-title">{r.title}</div>
                                    <div className="reviewer-history-meta">
                                        <span className={`status-badge ${r.recommendation === 'accept' ? 'status-green' : r.recommendation === 'reject' ? 'status-red' : 'status-orange'}`}>{r.recommendation}</span>
                                        <span className="reviewer-history-score"><Star size={12} fill="currentColor" /> {r.total_score} / 25</span>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <div className="modal-footer"><button className="secondary-btn" onClick={() => setShowHistory(false)}>Close</button></div>
            </div>
        </div>
      )}

    </div>
  );
}

