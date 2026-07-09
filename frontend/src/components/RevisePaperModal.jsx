// Simple note: Modal that lets an author upload a revised version of a paper.
import React, { useState } from "react";
import axios from "axios";
import { X, Upload, Loader2 } from "lucide-react";
import "../styles/dashboard.css";

export default function RevisePaperModal({ paper, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const token = localStorage.getItem("token");

  const handleSubmit = async () => {
    if (!file) {
      setError("Please select a PDF file.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      await axios.post(
        `https://jpms-2.onrender.com/papers/revise/${paper.paper_id}`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      const message =
        err.response?.data?.detail || "Failed to upload revised paper.";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: "520px" }}
      >
        <div className="modal-header">
          <div>
            <h3>Upload Revised Paper</h3>
            <p className="subtitle">Paper: {paper.title}</p>
          </div>
          <button className="close-btn" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label className="form-label">Revised PDF</label>
            <input
              type="file"
              accept="application/pdf"
              className="form-input"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </div>

          {error && (
            <div className="empty-state error" style={{ marginTop: "10px" }}>
              <p>{error}</p>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="secondary-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-btn"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <Loader2 className="spin-icon" size={18} />
            ) : (
              <>
                <Upload size={16} style={{ marginRight: "6px" }} />
                Upload Revision
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

