// Simple note: Reviewer list page for assigned papers and quick navigation.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { getAssignedPapers } from "../services/api";
import "../styles/dashboard.css";

export default function ReviewerPapers() {
  const [papers, setPapers] = useState([]);
  const [declinePaper, setDeclinePaper] = useState(null);
  const [declineReason, setDeclineReason] = useState("");
  const navigate = useNavigate();

  const getInvitationStatus = (paper) =>
    (paper?.invitation_status || "pending").toString().trim().toLowerCase();

  const loadPapers = () => {
    getAssignedPapers().then((res) => {
      setPapers(res.data);
    });
  };

  useEffect(() => {
    loadPapers();
  }, []);

  const respondToInvitation = async (paperId, decision, reason = "") => {
    await api.post(`/reviewer/assignments/${paperId}/respond`, { decision, reason: reason.trim() });
    setDeclinePaper(null);
    setDeclineReason("");
    loadPapers();
  };

  return (
    <div className="container">
      <h2>Assigned Papers</h2>

      <table className="table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Status</th>
            <th>Deadline</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {papers.map((p) => (
            <tr key={p.paper_id}>
              <td>{p.title}</td>
              <td>
                {getInvitationStatus(p) === "accepted"
                  ? p.review_status
                  : getInvitationStatus(p)}
              </td>
              <td>{p.deadline?.slice(0, 10) || "-"}</td>
              <td>
                {getInvitationStatus(p) === "pending" ? (
                  <>
                    <button onClick={() => respondToInvitation(p.paper_id, "accept")}>Accept</button>
                    <button onClick={() => setDeclinePaper(p)}>Decline</button>
                  </>
                ) : (
                  <button onClick={() => navigate(`/reviewer/paper/${p.paper_id}`)}>
                    View
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {declinePaper && (
        <div className="modal-overlay" onClick={() => setDeclinePaper(null)}>
          <div className="modal-content reviewer-decline-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Decline Review Invitation</h3>
                <p className="subtitle">{declinePaper.title}</p>
              </div>
              <button className="close-btn" onClick={() => setDeclinePaper(null)}>x</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Reason</label>
                <textarea
                  className="form-input reviewer-decline-textarea"
                  value={declineReason}
                  onChange={(e) => setDeclineReason(e.target.value)}
                  placeholder="Optional reason for the admin."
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
                onClick={() => respondToInvitation(declinePaper.paper_id, "decline", declineReason)}
              >
                Decline Invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

