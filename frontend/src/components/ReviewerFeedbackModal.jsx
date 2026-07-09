// Simple note: Modal for viewing detailed reviewer feedback and scores.
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  X,
  User,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  AlertCircle,
  Loader2,
  FileText
} from "lucide-react";
import "../styles/dashboard.css";

export default function ReviewerFeedbackModal({ paper, onClose }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("token");
  const submittedAuthors = Array.isArray(paper?.submitted_authors) ? paper.submitted_authors : [];
  const primarySubmittedAuthor = submittedAuthors.find((a) => a?.is_primary) || submittedAuthors[0] || null;
  const fallbackAuthorName = paper?.author_name || primarySubmittedAuthor?.name || "Unknown";
  const fallbackAuthorEmail = paper?.author_email || primarySubmittedAuthor?.email || "-";

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await axios.get(
          `https://jpms-2.onrender.com/admin/paper-reviews/${paper.paper_id}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        setReviews(res.data);
      } catch (err) {
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, [paper.paper_id, token]);

  // Recommendation visuals
  const getRecommendationVisuals = (rec) => {
    const lowerRec = rec ? rec.toLowerCase() : "";
    if (lowerRec.includes("accept"))
      return { color: "#16a34a", icon: <ThumbsUp size={14} />, bg: "#dcfce7", label: "Recommend Accept" };
    if (lowerRec.includes("reject"))
      return { color: "#dc2626", icon: <ThumbsDown size={14} />, bg: "#fee2e2", label: "Recommend Reject" };
    if (lowerRec.includes("revise"))
      return { color: "#ea580c", icon: <AlertCircle size={14} />, bg: "#ffedd5", label: "Recommend Revision" };
    return { color: "#64748b", icon: <FileText size={14} />, bg: "#f1f5f9", label: "No Recommendation" };
  };

  // Human-readable labels for scores
  const scoreLabels = {
    originality: "Originality",
    technical_quality: "Technical Quality",
    clarity: "Clarity of Presentation",
    relevance: "Relevance to Journal",
    contribution: "Overall Contribution",
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "760px" }}
      >
        {/* Header */}
        <div className="modal-header">
          <div>
            <h3>Reviewer Feedback</h3>
            <p className="subtitle" style={{ fontSize: "0.85rem" }}>
              Feedback for:{" "}
              <span style={{ fontWeight: 600, color: "var(--primary)" }}>
                {paper.title}
              </span>
            </p>
            <div style={{ marginTop: "8px", fontSize: "0.85rem", color: "var(--text-muted)" }}>
              <strong style={{ color: "var(--text-main)" }}>Author:</strong> {fallbackAuthorName}
              {"  "}
              <span>({fallbackAuthorEmail})</span>
            </div>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body reviewer-feedback-body">
          {submittedAuthors.length > 0 && (
            <div
              style={{
                marginBottom: "1rem",
                background: "#f8fafc",
                border: "1px solid var(--border)",
                borderRadius: "8px",
                padding: "12px",
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: "8px", fontSize: "0.9rem" }}>
                Submitted Authors
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                {submittedAuthors.map((a) => (
                  <div
                    key={`feedback-author-${paper.paper_id}-${a.author_order ?? a.name ?? "unknown"}`}
                    style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}
                  >
                    <span>
                      {(a.author_order ? `${a.author_order}. ` : "") + (a.name || "Unknown")}
                    </span>
                    <span style={{ color: "var(--text-muted)" }}>
                      {a.email || (a.is_primary ? fallbackAuthorEmail : "-")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
           {loading ? (
            <div style={{ padding: "3rem", textAlign: "center", color: "var(--text-muted)" }}>
              <Loader2 size={32} className="spin-icon" />
              <p>Loading Reviews...</p>
            </div>
          ) : reviews.length === 0 ? (
            <div
              style={{
                padding: "3rem",
                textAlign: "center",
                background: "white",
                borderRadius: "8px",
                border: "1px solid var(--border)",
              }}
            >
              <MessageSquare size={48} strokeWidth={1} style={{ opacity: 0.5 }} />
              <p>No reviews have been submitted yet.</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              {reviews.map((r, i) => {
                const visuals = getRecommendationVisuals(r.recommendation);
                const reviewedAt = r.submitted_at ? new Date(r.submitted_at).toLocaleDateString() : "-";

                return (
                  <div key={i} className="reviewer-feedback-card">
                    {/* Header */}
                    <div className="reviewer-feedback-header">
                      <div className="reviewer-feedback-left">
                        <div className="reviewer-avatar-md">
                          <User size={18} />
                        </div>
                        <div>
                          <div className="reviewer-name">{r.reviewer_name}</div>
                          <div className="reviewer-subline">
                            <span>Completed</span>
                            <span className="reviewer-dot">?</span>
                            <span>{reviewedAt}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className="reviewer-badge"
                        style={{ backgroundColor: visuals.bg, color: visuals.color }}
                      >
                        {visuals.icon} {visuals.label}
                      </span>
                    </div>

                    {/* Comments */}
                    <div className="reviewer-section">
                      <label className="reviewer-section-label">Reviewer Comments</label>
                      <div className="reviewer-comment-box">
                        {r.comments || (
                          <em style={{ color: "var(--text-muted)" }}>
                            No comments provided.
                          </em>
                        )}
                      </div>
                    </div>

                    {/* Scores Section */}
                    {r.scores && (
                      <div className="reviewer-section">
                        <label className="reviewer-section-label">Evaluation Scores</label>
                        <div className="reviewer-score-grid">
                          {Object.entries(r.scores).map(([key, value]) => (
                            <div key={key} className="reviewer-score-item">
                              <div className="reviewer-score-top">
                                <span>{scoreLabels[key] || key}</span>
                                <strong>{value} / 5</strong>
                              </div>
                              <div className="reviewer-score-bar">
                                <div
                                  className="reviewer-score-fill"
                                  style={{ width: `${Math.min(100, (value / 5) * 100)}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="secondary-btn" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

