// Simple note: Admin report page for exporting and reviewing summary data.
import axios from "axios";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function AdminReport() {
  const [report, setReport] = useState(null);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const fetchReport = async () => {
    try {
      const res = await axios.get(
        "https://jpms-2.onrender.com/admin/report",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setReport(res.data);
    } catch (err) {
      alert("Failed to load report");
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  if (!report) return <p>Loading report...</p>;

  return (
    <div className="dashboard-container">
      <h1>Admin Report</h1>

      {/* 🔙 Back */}
      <button
        className="secondary-btn"
        style={{ marginBottom: "16px" }}
        onClick={() => navigate("/admin-dashboard")}
      >
        ← Back to Dashboard
      </button>

      <div className="analytics-grid">
        <div className="analytics-card">
          <h3>Total Submissions</h3>
          <p>{report.submissions.total}</p>
        </div>

        <div className="analytics-card">
          <h3>Pending</h3>
          <p>{report.submissions.pending}</p>
        </div>

        <div className="analytics-card">
          <h3>Under Review</h3>
          <p>{report.submissions.under_review}</p>
        </div>

        <div className="analytics-card">
          <h3>Accepted</h3>
          <p>{report.submissions.accepted}</p>
        </div>

        <div className="analytics-card">
          <h3>Rejected</h3>
          <p>{report.submissions.rejected}</p>
        </div>

        <div className="analytics-card">
          <h3>Total Reviewers</h3>
          <p>{report.reviews.total_reviewers}</p>
        </div>

        <div className="analytics-card">
          <h3>Total Reviews</h3>
          <p>{report.reviews.total_reviews}</p>
        </div>

        <div className="analytics-card">
          <h3>Avg Reviews / Paper</h3>
          <p>{report.reviews.avg_reviews_per_paper}</p>
        </div>
      </div>
    </div>
  );
}

export default AdminReport;

