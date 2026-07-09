// Simple note: Author timeline view of each paper status step over time.
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock3,
  FileText,
  Files,
  GitBranch,
  History,
  Loader2,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

import DecisionHistoryModal from "../components/DecisionHistoryModal";

export default function AuthorTimeline() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  // Core state for paper selection and timeline rendering.
  const [papers, setPapers] = useState([]);
  const [selectedPaperId, setSelectedPaperId] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [loadingPapers, setLoadingPapers] = useState(true);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [decisionHistoryPaper, setDecisionHistoryPaper] = useState(null);

  useEffect(() => {
    // Redirect unauthenticated users before making API requests.
    if (!token) {
      navigate("/login");
      return;
    }

    const fetchPapers = async () => {
      try {
        setLoadingPapers(true);
        const res = await axios.get("https://jpms-2.onrender.com/papers/my", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const list = res.data || [];
        setPapers(list);
        if (list.length > 0) {
          // Default to the latest submission to surface the most relevant timeline first.
          const mostRecent = [...list].sort(
            (a, b) => new Date(b.submitted_at) - new Date(a.submitted_at)
          )[0];
          setSelectedPaperId(mostRecent.paper_id);
        }
      } catch (err) {
        if (err.response?.status === 401) navigate("/login");
      } finally {
        setLoadingPapers(false);
      }
    };

    fetchPapers();
  }, [navigate, token]);

  useEffect(() => {
    // Load timeline whenever the selected paper changes.
    const fetchTimeline = async () => {
      if (!selectedPaperId) {
        setTimeline([]);
        return;
      }
      setLoadingTimeline(true);
      try {
        const res = await axios.get(
          `https://jpms-2.onrender.com/papers/timeline/${selectedPaperId}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        setTimeline(Array.isArray(res.data) ? res.data : []);
      } catch {
        setTimeline([]);
      } finally {
        setLoadingTimeline(false);
      }
    };

    fetchTimeline();
  }, [selectedPaperId, token]);

  // Memoize lookup to avoid scanning papers on every render.
  const selectedPaper = useMemo(
    () => papers.find((p) => p.paper_id === selectedPaperId),
    [papers, selectedPaperId]
  );
  const sortedTimeline = useMemo(
    () =>
      [...timeline].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      ),
    [timeline]
  );
  const lastEvent = sortedTimeline.length > 0 ? sortedTimeline[sortedTimeline.length - 1] : null;

  const getEventIcon = (type) => {
    switch ((type || "").toLowerCase()) {
      case "submitted":
      case "resubmitted":
        return <FileText size={16} />;
      case "assigned":
        return <UserCheck size={16} />;
      case "deadline":
        return <Clock3 size={16} />;
      case "review_completed":
        return <CheckCircle2 size={16} />;
      case "decision":
        return <ShieldCheck size={16} />;
      default:
        return <GitBranch size={16} />;
    }
  };

  return (
    <div className="dashboard-container">
      <div className="timeline-hero card">
        <div className="timeline-hero-header">
          <button
            className="secondary-btn"
            onClick={() => navigate("/author-dashboard")}
            title="Back to Dashboard"
          >
            <ArrowLeft size={18} /> Back
          </button>
          <div>
            <h1>Timeline</h1>
            <p className="subtitle">Track your paper's review journey</p>
          </div>
          <div className="timeline-hero-actions">
            <button
              className="secondary-btn"
              onClick={() => navigate("/my-papers")}
              title="Go to My Papers"
            >
              <Files size={16} /> My Papers
            </button>
            <button
              className="secondary-btn"
              onClick={() => selectedPaper && setDecisionHistoryPaper(selectedPaper)}
              disabled={!selectedPaper}
              title={selectedPaper ? "View feedback & editor notes" : "Select a paper first"}
            >
              <History size={16} /> History
            </button>
          </div>
        </div>

        <div className="timeline-toolbar">
          <div className="timeline-label">
            <History size={16} />
            <span>Select Paper</span>
          </div>
          <select
            className="timeline-select"
            value={selectedPaperId || ""}
            onChange={(e) => setSelectedPaperId(Number(e.target.value))}
            disabled={loadingPapers || papers.length === 0}
          >
            {papers.length === 0 ? (
              <option value="">No papers available</option>
            ) : (
              papers.map((p) => (
                <option key={p.paper_id} value={p.paper_id}>
                  #{p.paper_id} - {p.title}
                </option>
              ))
            )}
          </select>
          {selectedPaper?.submitted_at && (
            <div className="timeline-submitted">
              <Calendar size={12} />
              <span>Submitted: {new Date(selectedPaper.submitted_at).toLocaleString()}</span>
            </div>
          )}
        </div>

        <div className="timeline-stats">
          <div className="timeline-stat-chip">
            <span className="timeline-stat-label">Total Events</span>
            <span className="timeline-stat-value">{sortedTimeline.length}</span>
          </div>
          <div className="timeline-stat-chip">
            <span className="timeline-stat-label">Current Status</span>
            <span className="timeline-stat-value">
              <span className="status-badge status-gray">
                {(selectedPaper?.status || "N/A").toString().replace("_", " ")}
              </span>
            </span>
          </div>
          <div className="timeline-stat-chip">
            <span className="timeline-stat-label">Latest Update</span>
            <span className="timeline-stat-value">
              {lastEvent?.timestamp ? new Date(lastEvent.timestamp).toLocaleString() : "N/A"}
            </span>
          </div>
        </div>
      </div>

      <div className="card timeline-card">
        {loadingPapers ? (
          <div className="empty-state">
            <Loader2 className="spin-icon" size={32} />
            <p>Loading papers...</p>
          </div>
        ) : loadingTimeline ? (
          <div className="empty-state">
            <Loader2 className="spin-icon" size={32} />
            <p>Loading timeline...</p>
          </div>
        ) : timeline.length === 0 ? (
          <div className="empty-state">
            <History size={40} style={{ color: "#cbd5e1", marginBottom: "10px" }} />
            <p>No timeline events yet.</p>
          </div>
        ) : (
          <div className="author-timeline">
            {/* Ensure chronological progression from submission to latest decision. */}
            {sortedTimeline.map((e, idx) => (
              <div key={`${e.type}-${e.timestamp}-${idx}`} className="author-timeline-item">
                <div className={`author-timeline-dot ${e.type}`}></div>
                <div className="author-timeline-content">
                  <div className="author-timeline-top">
                    <div className="author-timeline-title">{e.label}</div>
                    <div className={`author-timeline-type-pill ${e.type || "default"}`}>
                      {getEventIcon(e.type)}
                      <span>{(e.type || "event").replace("_", " ")}</span>
                    </div>
                  </div>
                  <div className="author-timeline-meta-row">
                    {e.meta?.reviewer_index ? (
                      <div className="author-timeline-meta">Reviewer #{e.meta.reviewer_index}</div>
                    ) : (
                      <div className="author-timeline-meta">Workflow update</div>
                    )}
                    <div className="author-timeline-time">
                      {new Date(e.timestamp).toLocaleString()}
                    </div>
                  </div>
                  {e.type === "decision" && e.meta?.note ? (
                    <div className="history-note" style={{ marginTop: "10px" }}>
                      <strong>Editor Note</strong>
                      <p>{e.meta.note}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {decisionHistoryPaper && (
        <DecisionHistoryModal
          paper={decisionHistoryPaper}
          onClose={() => setDecisionHistoryPaper(null)}
        />
      )}
    </div>
  );
}

