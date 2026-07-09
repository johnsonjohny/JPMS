// Simple note: Modal used by admin to publish the final accept/reject decision.
import React, { useState } from "react";
import axios from "axios";
import { X, CheckCircle, XCircle, AlertTriangle, FileText, Send } from "lucide-react";
import "../styles/dashboard.css";

export default function FinalDecisionModal({ paper, onClose, refreshPapers }) {
  const [decision, setDecision] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const token = localStorage.getItem("token");

  const submitDecision = async () => {
    if (!decision) {
      alert("Please select a decision");
      return;
    }

    setLoading(true);

    try {
      await axios.post(
        "https://jpms-2.onrender.com/admin/final-decision",
        {
          paper_id: paper.paper_id,
          decision,
          note,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      // No alert needed if we close immediately, or use a toast. 
      // For now, simple alert is fine or just close.
      onClose();
      refreshPapers();
    } catch (err) {
      alert("Failed to save decision.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to get color/icon based on current selection
  const getDecisionVisuals = () => {
    switch(decision) {
      case "accepted": return { color: "#16a34a", icon: <CheckCircle size={20} /> };
      case "rejected": return { color: "#dc2626", icon: <XCircle size={20} /> };
      case "revise": return { color: "#ea580c", icon: <AlertTriangle size={20} /> };
      default: return { color: "var(--text-muted)", icon: <FileText size={20} /> };
    }
  };

  const visuals = getDecisionVisuals();

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "640px" }}>
        
        {/* Header */}
        <div className="modal-header">
          <div>
            <h3>Final Decision</h3>
            <p className="subtitle" style={{ fontSize: "0.85rem" }}>
              Submit the final verdict for this paper.
            </p>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="modal-body final-decision-body">
          
          {/* Paper Summary */}
          <div className="final-decision-card">
            <label className="final-decision-label">Paper Title</label>
            <div className="final-decision-title">
              <FileText size={18} />
              <span>{paper.title}</span>
            </div>
          </div>

          {/* Decision Select */}
          <div className="form-group">
            <label className="form-label">Verdict</label>
            <div className="final-decision-options">
              <button
                type="button"
                className={`final-decision-option ${decision === "accepted" ? "selected accept" : ""}`}
                onClick={() => setDecision("accepted")}
              >
                <CheckCircle size={18} />
                Accept
              </button>
              <button
                type="button"
                className={`final-decision-option ${decision === "revise" ? "selected revise" : ""}`}
                onClick={() => setDecision("revise")}
              >
                <AlertTriangle size={18} />
                Revise
              </button>
              <button
                type="button"
                className={`final-decision-option ${decision === "rejected" ? "selected reject" : ""}`}
                onClick={() => setDecision("rejected")}
              >
                <XCircle size={18} />
                Reject
              </button>
            </div>
            <div className="final-decision-hint">
              {decision
                ? `Selected: ${decision}`
                : "Select a final decision to continue"}
            </div>
          </div>

          {/* Note */}
          <div className="form-group">
            <label className="form-label">Decision Note (Optional)</label>
            <textarea
              className="form-input"
              rows="4"
              placeholder="Add comments regarding this decision..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              style={{ resize: "vertical" }}
            />
          </div>

        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button className="secondary-btn" onClick={onClose} style={{ marginRight: "10px" }}>
            Cancel
          </button>
          
          <button
            className={`primary-btn final-decision-submit ${decision === "rejected" ? "reject" : decision === "accepted" ? "accept" : decision === "revise" ? "revise" : ""}`}
            onClick={submitDecision}
            disabled={loading}
          >
            {loading ? "Saving..." : (
              <>
                <Send size={16} /> Submit Decision
              </>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}

