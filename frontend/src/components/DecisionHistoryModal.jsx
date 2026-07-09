// Simple note: Modal that shows past editor decisions for a selected paper.
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  X,
  History,
  User,
  MessageSquare,
  Star,
  Clock,
  Shield,
  CheckCircle,
  AlertCircle,
  Loader2,
  FileText
} from "lucide-react";
import "../styles/dashboard.css";

export default function DecisionHistoryModal({ paper, onClose }) {
  const [activeTab, setActiveTab] = useState("decisions"); // 'decisions' | 'reviews'
  const [decisions, setDecisions] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!paper) return;

    const fetchData = async () => {
      try {
        const token = localStorage.getItem("token");
        const role = localStorage.getItem("role"); // ✅ Check User Role

        let decisionUrl, reviewsUrl;

        // ✅ 1. Select Correct API based on Role
        if (role === "AUTHOR") {
          decisionUrl = `https://jpms-2.onrender.com/papers/decision-history/${paper.paper_id}`;
          reviewsUrl = `https://jpms-2.onrender.com/papers/author/reviews/${paper.paper_id}`;
        } else {
          // ADMIN (or Reviewer viewing history)
          decisionUrl = `https://jpms-2.onrender.com/admin/decision-history/${paper.paper_id}`;
          reviewsUrl = `https://jpms-2.onrender.com/admin/paper-reviews/${paper.paper_id}`; 
        }

        // ✅ 2. Fetch Data Gracefully (One failure won't stop the other)
        const [decisionRes, reviewRes] = await Promise.allSettled([
          axios.get(decisionUrl, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(reviewsUrl, { headers: { Authorization: `Bearer ${token}` } })
        ]);

        // Handle Decisions
        if (decisionRes.status === "fulfilled") {
          setDecisions(decisionRes.value.data || []);
        } else {
          const status = decisionRes.reason?.response?.status;
          // Only set error if it's strictly permission denied
          if (status === 403) {
            setError("You do not have permission to view this history.");
          } else if (status === 404) {
            setDecisions([]);
          } else {
          }
        }

        // Handle Reviews
        if (reviewRes.status === "fulfilled") {
          const data = reviewRes.value.data;
          // Handle different response structures (Array vs { reviews: [] })
          setReviews(Array.isArray(data) ? data : data?.reviews || []);
        } else {
          const status = reviewRes.reason?.response?.status;
          if (status === 404) {
            setReviews([]);
          } else {
            setReviews([]); // Default to empty on error
          }
        }

      } catch (err) {
        setError("Failed to load history.");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [paper]);

  // Helper: Status Colors & Icons
  const getStatusConfig = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted": return { color: "status-green", icon: <CheckCircle size={14} /> };
      case "rejected": return { color: "status-red", icon: <AlertCircle size={14} /> };
      case "revise": return { color: "status-orange", icon: <Clock size={14} /> };
      default: return { color: "status-gray", icon: <History size={14} /> };
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content decision-history-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="modal-header decision-history-header">
          <div>
            <h3 className="decision-history-title">
              <History size={18} className="decision-history-title-icon" />
              Paper History
            </h3>
            <p className="subtitle decision-history-subtitle">
              {paper.title}
            </p>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* TABS */}
        <div className="decision-history-tabs">
          <button
            onClick={() => setActiveTab("decisions")}
            className={`decision-history-tab ${activeTab === "decisions" ? "active" : ""}`}
          >
            <Shield size={16} /> Editor Decisions ({decisions.length})
          </button>
          <button
            onClick={() => setActiveTab("reviews")}
            className={`decision-history-tab ${activeTab === "reviews" ? "active" : ""}`}
          >
            <MessageSquare size={16} /> Reviewer Feedback ({reviews.length})
          </button>
        </div>

        {/* BODY */}
        <div className="modal-body decision-history-body">
          
          {loading ? (
            <div className="empty-state">
              <Loader2 className="spin-icon" size={32} />
              <p>Loading history...</p>
            </div>
          ) : error ? (
            <div className="empty-state">
              <AlertCircle size={32} style={{ color: "var(--danger)" }} />
              <p style={{ color: "var(--danger)" }}>{error}</p>
            </div>
          ) : (
            <>
              {/*TAB 1: EDITOR DECISIONS */}
              {activeTab === "decisions" && (
                <div className="history-list">
                  {decisions.length === 0 ? (
                    <div className="empty-state">
                      <p>No editor decisions recorded yet.</p>
                    </div>
                  ) : (
                    decisions.map((d, index) => {
                      const { color, icon } = getStatusConfig(d.final_decision);
                      return (
                        <div key={index} className="history-card">
                          
                          {/* Header */}
                          <div className="history-card-header">
                            <span className={`status-badge ${color} history-status-badge`}>
                              {icon}
                              <span className="history-status-text">{d.final_decision}</span>
                            </span>
                            <span className="history-date">
                              <Clock size={12} /> {new Date(d.decided_at).toLocaleString()}
                            </span>
                          </div>

                          {/* Editor Info */}
                          <div className="history-meta">
                            <div className="history-avatar"><User size={14} /></div>
                            <div className="history-editor-meta">
                              <div className="history-editor-name">{d.editor_name || "Administrator"}</div>
                              <div className="history-editor-role">{d.editor_role || "Editor"}</div>
                            </div>
                          </div>

                          {/* Note */}
                          {d.decision_note && (
                            <div className="history-note">
                              <strong>Note</strong>
                              <p>{d.decision_note}</p>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* TAB 2: REVIEWER FEEDBACK */}
              {activeTab === "reviews" && (
                <div className="history-list">
                  {reviews.length === 0 ? (
                    <div className="empty-state">
                      <p>No reviewer feedback submitted yet.</p>
                    </div>
                  ) : (
                    reviews.map((r, index) => {
                      const { color, icon } = getStatusConfig(r.recommendation);
                      return (
                        <div key={index} className="history-card">
                          
                          {/* Review Header */}
                          <div className="history-card-header">
                            <div className="history-reviewer-block">
                              <div className="history-reviewer-header">
                                <div className="history-avatar reviewer"><User size={14} /></div>
                                <span className="history-reviewer-name">
                                  {r.reviewer_name || r.reviewer_label || `Reviewer ${index + 1}`}
                                </span>
                              </div>
                              <span className={`status-badge ${color} history-reviewer-badge`}>
                                {icon} {(r.recommendation || "").replace("_", " ")}
                              </span>
                            </div>
                            <span className="history-date">
                              {new Date(r.submitted_at).toLocaleString()}
                            </span>
                          </div>

                          {/* Scores */}
                          {r.scores && (
                            <div className="history-score-grid">
                              {Object.entries(r.scores).map(([key, value]) => (
                                <div key={key} className="history-score-row">
                                  <span className="history-score-key">{key.replace(/_/g, " ")}</span>
                                  <div className="history-score-value">
                                    {value}<span className="history-score-total">/5</span> <Star size={10} fill="#eab308" />
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Comments */}
                          <div className="history-comment">
                            <strong>Comments</strong>
                            <p>
                              {r.comments}
                            </p>
                          </div>

                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* FOOTER */}
        <div className="modal-footer">
          <button className="secondary-btn" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

