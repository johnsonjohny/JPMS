// Simple note: Author page to view papers, status, and reviewer outcomes.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  FileText,
  Download,
  Eye,
  Search,
  ArrowLeft,
  X,
  Calendar,
  Info,
  CheckCircle,
  Clock,
  AlertCircle,
  Loader2,
  Sparkles,
  History,
  Upload
} from "lucide-react";

import DecisionHistoryModal from "../components/DecisionHistoryModal"; 

export default function MyPapers() {
  const navigate = useNavigate();

  // =========================
  // STATE
  // =========================
  const [papers, setPapers] = useState([]);
  const [filteredPapers, setFilteredPapers] = useState([]);
  
  // Modal States
  const [selectedPaper, setSelectedPaper] = useState(null);
  const [decisionHistoryPaper, setDecisionHistoryPaper] = useState(null); 
  const [resubmitPaper, setResubmitPaper] = useState(null);
  const [resubmitFile, setResubmitFile] = useState(null);
  const [resubmitLoading, setResubmitLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [authorInfo, setAuthorInfo] = useState(null);

  // =========================
  // FETCH PAPERS
  // =========================
  useEffect(() => {
    const fetchMyPapers = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get("https://jpms-2.onrender.com/papers/my", {
          headers: { Authorization: `Bearer ${token}` },
        });

        setPapers(res.data || []);
        setFilteredPapers(res.data || []);
      } catch (err) {
        setError("Failed to load papers.");
      } finally {
        setLoading(false);
      }
    };
    fetchMyPapers();
  }, []);


  const refreshPapers = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("https://jpms-2.onrender.com/papers/my", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPapers(res.data || []);
      setFilteredPapers(res.data || []);
    } catch (err) {
    }
  };

  useEffect(() => {
    const fetchAuthorInfo = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setAuthorInfo(res.data);
      } catch (err) {
      }
    };

    fetchAuthorInfo();
  }, []);


  // =========================
  // SEARCH
  // =========================
  useEffect(() => {
    const q = searchQuery.toLowerCase();
    setFilteredPapers(
      papers.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.status.toLowerCase().includes(q)
      )
    );
  }, [searchQuery, papers]);

  // =========================
  // ACTIONS
  // =========================
  const viewPDF = async (paperId) => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `https://jpms-2.onrender.com/papers/download/${paperId}`,
        { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" }
      );
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      window.open(url, "_blank");
    } catch {
      alert("Unable to open PDF");
    }
  };

  const downloadPDF = async (paperId) => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get(
        `https://jpms-2.onrender.com/papers/download/${paperId}`,
        { headers: { Authorization: `Bearer ${token}` }, responseType: "blob" }
      );
      const url = window.URL.createObjectURL(
        new Blob([res.data], { type: "application/pdf" })
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = `paper_${paperId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      alert("Download failed");
    }
  };

  // =========================
  // UI HELPERS
  // =========================
  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted": return "status-green";
      case "rejected": return "status-red";
      default: return "status-orange";
    }
  };

  const getStatusIcon = (status) => {
    switch (status?.toLowerCase()) {
      case "accepted": return <CheckCircle size={14} style={{ marginRight: '6px' }} />;
      case "rejected": return <AlertCircle size={14} style={{ marginRight: '6px' }} />;
      default: return <Clock size={14} style={{ marginRight: '6px' }} />;
    }
  };

  const isCompleted = (status) => {
    const s = status?.toLowerCase();
    return s === "accepted" || s === "rejected";
  };

  const isRevisionRequested = (status) => {
    const s = status?.toLowerCase();
    return s === "revise";
  };

  const isResubmitted = (status) => {
    const s = status?.toLowerCase();
    return s === "resubmitted";
  };

  const canViewHistory = (status) => {
    // Authors need access to the editor note + reviewer feedback for revise decisions too.
    return isCompleted(status) || isRevisionRequested(status) || isResubmitted(status);
  };

  const handleResubmit = async () => {
    if (!resubmitPaper || !resubmitFile) return;
    setResubmitLoading(true);
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("file", resubmitFile);

      await axios.post(
        `https://jpms-2.onrender.com/papers/revise/${resubmitPaper.paper_id}`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setResubmitPaper(null);
      setResubmitFile(null);
      await refreshPapers();
    } catch (err) {
      alert("Resubmission failed.");
    } finally {
      setResubmitLoading(false);
    }
  };

  // =========================
  // RENDER
  // =========================
  return (
    <div className="dashboard-container">

      {/* HEADER */}
      <div className="dashboard-header" style={{ alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <button 
            className="secondary-btn" 
            onClick={() => navigate("/author-dashboard")}
            style={{ padding: "8px 14px", border: "1px solid var(--border)", borderRadius: "8px" }}
            title="Back to Dashboard"
          >
            <ArrowLeft size={20} /> Back
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.8rem" }}>My Papers</h1>
            <p className="subtitle" style={{ margin: "4px 0 0 0" }}>Manage and track your submissions</p>
          </div>
        </div>
      </div>

      {/* SEARCH TOOLBAR */}
      <div className="card" style={{ marginBottom: "1.5rem", padding: "1rem" }}>
        <div className="input-wrapper" style={{ maxWidth: "400px" }}>
          <Search size={18} className="input-icon" />
          <input
            type="text"
            placeholder="Search by title or status..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="form-input with-icon"
          />
        </div>
      </div>

      {/* TABLE CARD */}
      <div className="card table-card">
        {loading ? (
          <div className="empty-state">
            <Loader2 className="spin-icon" size={32} />
            <p>Loading papers...</p>
          </div>
        ) : error ? (
          <div className="empty-state error">
            <AlertCircle size={32} />
            <p>{error}</p>
          </div>
        ) : filteredPapers.length === 0 ? (
          <div className="empty-state">
            <Sparkles size={40} style={{ color: "#cbd5e1", marginBottom: "10px" }} />
            <p>No papers found matching your criteria.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="custom-table">
              <thead>
                <tr>
                  <th style={{ width: "40%" }}>Paper Details</th>
                  <th style={{ width: "15%" }}>Submitted</th>
                  <th style={{ width: "15%" }}>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPapers.map((paper) => (
                  <tr key={paper.paper_id}>
                    <td>
                      <div className="cell-content title-wrapper">
                        <div className="file-icon-sm">
                          <FileText size={20} />
                        </div>
                        <div>
                          <span className="truncate-text" title={paper.title} style={{ fontWeight: 600, display: "block", fontSize: "0.95rem" }}>
                            {paper.title}
                          </span>
                          <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>ID: #{paper.paper_id}</span>
                        </div>
                      </div>
                    </td>
                    
                    <td>
                      <div className="cell-content" style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>
                        <Calendar size={14} style={{ marginRight: "6px" }} />
                        {new Date(paper.submitted_at).toLocaleDateString()}
                      </div>
                    </td>

                    <td>
                      <span className={`status-badge ${getStatusColor(paper.status)}`}>
                        {getStatusIcon(paper.status)}
                        {paper.status.replace("_", " ")}
                      </span>
                    </td>

                    <td>
                      <div className="cell-content actions-wrapper">
                        
                        {/* Info Button */}
                        <button 
                          className="action-icon-btn" 
                          title="View Details"
                          onClick={() => setSelectedPaper(paper)}
                        >
                          <Info size={18} />
                        </button>

                        {/* View PDF */}
                        <button 
                          className="action-icon-btn" 
                          title="View PDF"
                          onClick={() => viewPDF(paper.paper_id)}
                        >
                          <Eye size={18} />
                        </button>

                        {/* Download PDF */}
                        <button 
                          className="action-icon-btn" 
                          title="Download PDF"
                          onClick={() => downloadPDF(paper.paper_id)}
                        >
                          <Download size={18} />
                        </button>

                        {/* Decision History */}
                        {canViewHistory(paper.status) && (
                          <button
                            className="action-icon-btn"
                            title="View Decision History"
                            onClick={() => setDecisionHistoryPaper(paper)}
                          >
                            <History size={18} />
                          </button>
                        )}

                        {/* Resubmit Revision */}
                        {isRevisionRequested(paper.status) && (
                          <button
                            className="action-icon-btn"
                            title="Resubmit Revision"
                            onClick={() => {
                              setResubmitPaper(paper);
                              setResubmitFile(null);
                            }}
                          >
                            <Upload size={18} />
                          </button>
                        )}

                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PAPER DETAILS MODAL */}
      {selectedPaper && (
        <div className="modal-overlay" onClick={() => setSelectedPaper(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "600px" }}>
            
            <div className="modal-header">
              <div>
                <h3>Paper Details</h3>
                <p className="subtitle" style={{ margin: 0, fontSize: "0.85rem" }}>ID: #{selectedPaper.paper_id}</p>
              </div>
              <button className="close-btn" onClick={() => setSelectedPaper(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Title</label>
                <div style={{ fontSize: "1rem", fontWeight: "600", color: "var(--text-main)", lineHeight: "1.4" }}>
                  {selectedPaper.title}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Author</label>
                <div style={{ fontSize: "0.95rem", color: "var(--text-main)" }}>
                  {authorInfo?.full_name || "—"}
                </div>
                <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  {authorInfo?.email || "—"}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Submitted At</label>
                <div style={{ fontSize: "0.9rem", color: "var(--text-main)" }}>
                  {selectedPaper.submitted_at ? new Date(selectedPaper.submitted_at).toLocaleString() : "—"}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Current Status</label>
                <div>
                  <span className={`status-badge ${getStatusColor(selectedPaper.status)}`}>
                    {getStatusIcon(selectedPaper.status)}
                    {selectedPaper.status.replace("_", " ")}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Abstract</label>
                <div style={{ padding: "12px 15px", background: "#f8fafc", borderRadius: "8px", fontSize: "0.9rem", lineHeight: "1.6", color: "var(--text-main)", border: "1px solid var(--border)" }}>
                  {selectedPaper.abstract || <span className="text-muted">No abstract available.</span>}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Keywords</label>
                <div style={{ padding: "12px 15px", background: "#f8fafc", borderRadius: "8px", border: "1px solid var(--border)" }}>
                  {selectedPaper.keywords ? (
                    <div className="keyword-tags">
                      {selectedPaper.keywords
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
            </div>

            <div className="modal-footer">
              {canViewHistory(selectedPaper.status) && (
                <button
                  className="secondary-btn"
                  onClick={() => {
                    setSelectedPaper(null);
                    setDecisionHistoryPaper(selectedPaper);
                  }}
                  style={{ marginRight: 'auto' }}
                >
                  <History size={14} style={{ marginRight: '6px' }} /> History
                </button>
              )}
              <button className="primary-btn" onClick={() => setSelectedPaper(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* DECISION HISTORY MODAL */}
      {decisionHistoryPaper && (
        <DecisionHistoryModal 
          paper={decisionHistoryPaper} 
          onClose={() => setDecisionHistoryPaper(null)} 
        />
      )}

      {resubmitPaper && (
        <div className="modal-overlay" onClick={() => setResubmitPaper(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "520px" }}>
            <div className="modal-header">
              <div>
                <h3>Resubmit Revision</h3>
                <p className="subtitle" style={{ margin: 0, fontSize: "0.85rem" }}>
                  Upload the revised PDF for this paper.
                </p>
              </div>
              <button className="close-btn" onClick={() => setResubmitPaper(null)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Paper</label>
                <div style={{ fontWeight: 600 }}>{resubmitPaper.title}</div>
              </div>

              <div className={`file-upload-box ${resubmitFile ? "has-file" : ""}`}>
                <input
                  type="file"
                  accept="application/pdf"
                  style={{ display: "none" }}
                  id="resubmit-file-input"
                  onChange={(e) => setResubmitFile(e.target.files?.[0] || null)}
                />
                <label htmlFor="resubmit-file-input" style={{ cursor: "pointer", display: "block" }}>
                  {!resubmitFile ? (
                    <div className="upload-placeholder">
                      <div className="cloud-icon-circle">
                        <Upload size={20} />
                      </div>
                      <p>Click to upload revised PDF</p>
                      <span className="sub-text">Only PDF files are allowed</span>
                    </div>
                  ) : (
                    <div className="file-selected">
                      <div className="file-icon-badge">
                        <FileText size={18} />
                      </div>
                      <div className="file-info">
                        <span className="file-name">{resubmitFile.name}</span>
                        <span className="file-size">{Math.round(resubmitFile.size / 1024)} KB</span>
                      </div>
                    </div>
                  )}
                </label>
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="secondary-btn"
                onClick={() => {
                  setResubmitPaper(null);
                  setResubmitFile(null);
                  setDecisionHistoryPaper(resubmitPaper);
                }}
              >
                <History size={14} style={{ marginRight: "6px" }} /> View Feedback
              </button>
              <button className="secondary-btn" onClick={() => setResubmitPaper(null)}>
                Cancel
              </button>
              <button className="primary-btn" onClick={handleResubmit} disabled={resubmitLoading || !resubmitFile}>
                {resubmitLoading ? "Submitting..." : "Submit Revision"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

