// Simple note: Modal UI to assign one or more reviewers to a paper.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Search, Calendar, Check, Loader2 } from "lucide-react";
import "../styles/dashboard.css";

export default function AssignReviewersModal({ paper, onClose, refreshPapers }) {
  const [reviewers, setReviewers] = useState([]);
  const [suggestedReviewers, setSuggestedReviewers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedReviewers, setSelectedReviewers] = useState([]);
  const [deadline, setDeadline] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const token = localStorage.getItem("token");
  const todayLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .split("T")[0];

  // ================= FETCH REVIEWERS =================
  useEffect(() => {
    const fetchReviewers = async () => {
      try {
        const [allRes, suggestedRes] = await Promise.all([
          axios.get(
            "https://jpms-2.onrender.com/admin/reviewers",
            { headers: { Authorization: `Bearer ${token}` } }
          ),
          axios.get(
            `https://jpms-2.onrender.com/admin/reviewer-suggestions?paper_id=${paper.paper_id}`,
            { headers: { Authorization: `Bearer ${token}` } }
          )
        ]);

        setReviewers(allRes.data);
        setSuggestedReviewers(suggestedRes.data);

        // Preselect active invitations/reviews; declined reviewers can be selected again to re-invite.
        setSelectedReviewers(
          (paper.reviewers || [])
            .filter(r => (r.invitation_status || "pending").toString().trim().toLowerCase() !== "declined")
            .map(r => r.user_id)
        );
      } catch {
        setReviewers([]);
        setSuggestedReviewers([]);
      } finally {
        setLoading(false);
      }
    };

    fetchReviewers();
  }, [paper, token]);

  // ================= TOGGLE =================
  const toggleReviewer = (id) => {
    setSelectedReviewers(prev =>
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  // ================= SUBMIT =================
  const handleConfirm = async () => {
    if (selectedReviewers.length === 0) {
      alert("Select at least one reviewer");
      return;
    }
    if (!deadline) {
      alert("Review deadline is required");
      return;
    }

    setSubmitting(true);
    try {
      const deadlineEndOfDay = `${deadline}T23:59:59`;
      await axios.post(
        "https://jpms-2.onrender.com/admin/assign-reviewers",
        {
          paper_id: paper.paper_id,
          reviewer_ids: selectedReviewers,
          deadline: deadlineEndOfDay
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      await refreshPapers();
      onClose();
    } catch (err) {
      alert(err?.response?.data?.detail || "Failed to assign reviewers");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredList = reviewers.filter(r =>
    r.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.expertise_keywords || "").toLowerCase().includes(searchQuery.toLowerCase())
  );
  const selectedReviewerObjects = reviewers.filter(r =>
    selectedReviewers.includes(r.user_id)
  );
  const existingReviewerMap = (paper.reviewers || []).reduce((acc, r) => {
    acc[r.user_id] = r;
    return acc;
  }, {});
  const suggestedMap = suggestedReviewers.reduce((acc, r) => {
    acc[r.user_id] = r;
    return acc;
  }, {});

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "650px", maxHeight: "85vh" }}
      >

        {/* HEADER */}
        <div className="modal-header">
          <div>
            <h3>Assign Reviewers</h3>
            <p className="subtitle" style={{ maxWidth: "520px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              Paper: {paper.title}
            </p>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* BODY */}
        <div className="modal-body">

          {/* Deadline */}
          <div className="assign-reviewer-grid">
            <div className="form-group">
              <label className="form-label">Review Deadline <span style={{ color: "#dc2626" }}>*</span></label>
              <div className="input-wrapper">
                <Calendar className="input-icon" size={18} />
                <input
                  type="date"
                  className="form-input with-icon"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  min={todayLocal}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Select Reviewers</label>
              <div className="input-wrapper">
                <Search className="input-icon" size={18} />
                <input
                  type="text"
                  className="form-input with-icon"
                  placeholder="Search reviewers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="reviewer-toolbar">
            <div className="reviewer-count">
              Selected: <strong>{selectedReviewers.length}</strong>
            </div>
            {selectedReviewers.length > 0 && (
              <button
                className="secondary-btn reviewer-clear-btn"
                onClick={() => setSelectedReviewers([])}
                type="button"
              >
                Clear All
              </button>
            )}
          </div>

          {selectedReviewerObjects.length > 0 && (
            <div className="reviewer-chips">
              {selectedReviewerObjects.map(r => (
                <span key={r.user_id} className="reviewer-chip">
                  {r.full_name}
                </span>
              ))}
            </div>
          )}

          {suggestedReviewers.length > 0 && (
            <div className="card" style={{ padding: "0.75rem", marginBottom: "1rem", background: "#f8fafc", border: "1px dashed var(--border)" }}>
              <div style={{ fontSize: "0.9rem", fontWeight: 600, marginBottom: "0.4rem" }}>
                Suggested Reviewers (keyword match)
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {suggestedReviewers.map((r) => (
                  <span key={r.user_id} style={{ fontSize: "0.8rem", padding: "4px 8px", borderRadius: "999px", background: "#e2e8f0" }}>
                    {r.full_name} • {r.match_keywords.join(", ")}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Reviewer List */}
          <div className="reviewer-list">
            {loading ? (
              <div className="empty-state">
                <Loader2 className="spin-icon" size={24} />
                Loading reviewers...
              </div>
            ) : filteredList.length === 0 ? (
              <div className="reviewer-empty">
                No reviewers found.
              </div>
            ) : (
              filteredList.map((r) => {
                const selected = selectedReviewers.includes(r.user_id);
                const suggested = suggestedMap[r.user_id];
                const existing = existingReviewerMap[r.user_id];
                 const existingLabel = existing
                   ? (existing.invitation_status || "pending").toString().trim().toLowerCase() === "declined"
                     ? "Declined before"
                     : (existing.invitation_status || "pending").toString().trim().toLowerCase() === "accepted"
                       ? "Already accepted"
                       : "Invitation pending"
                   : "";
                const initials = r.full_name
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();
                return (
                  <div
                    key={r.user_id}
                    className={`reviewer-item ${selected ? "selected" : ""}`}
                    onClick={() => toggleReviewer(r.user_id)}
                  >
                    <div className="reviewer-left">
                      <div className="reviewer-avatar">{initials}</div>
                      <div className="reviewer-meta">
                        <strong>{r.full_name}</strong>
                        <div className="reviewer-email">{r.email}</div>
                        {suggested && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                            Match: {suggested.match_keywords.join(", ")}
                          </div>
                        )}
                        {!suggested && r.expertise_keywords && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                            Expertise: {r.expertise_keywords}
                          </div>
                        )}
                        {existingLabel && (
                          <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px" }}>
                            Status: {existingLabel}
                          </div>
                        )}
                      </div>
                    </div>
                    {selected && <Check size={18} />}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* FOOTER */}
        <div className="modal-footer">
          <button className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button className="primary-btn" onClick={handleConfirm} disabled={submitting}>
            {submitting ? <Loader2 className="spin-icon" size={18} /> : "Confirm Assignment"}
          </button>
        </div>

      </div>
    </div>
  );
}

