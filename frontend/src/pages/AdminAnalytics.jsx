// Simple note: Admin analytics page for high-level system and paper metrics.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import { 
  BarChart2, 
  Users, 
  FileText, 
  MessageSquare, 
  Activity,
  Loader2,
  ArrowLeft,
  CheckCircle,
  Clock,
  AlertCircle
} from "lucide-react";

function AdminAnalytics() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  const fetchAnalytics = async () => {
    try {
      const res = await axios.get(
        "https://jpms-2.onrender.com/admin/analytics",
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setAnalytics(res.data);
    } catch (err) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  // Calculate percentage
  const getPercentage = (count) => {
    if (!analytics?.total_papers) return 0;
    return Math.round((count / analytics.total_papers) * 100);
  };

  // Helper for status colors
  const getStatusColor = (status) => {
    switch(status?.toLowerCase()) {
      case 'accepted': return 'status-green';
      case 'rejected': return 'status-red';
      default: return 'status-orange';
    }
  };

  const getStatusIcon = (status) => {
    switch(status?.toLowerCase()) {
      case 'accepted': return <CheckCircle size={14} style={{marginRight:'6px'}}/>;
      case 'rejected': return <AlertCircle size={14} style={{marginRight:'6px'}}/>;
      default: return <Clock size={14} style={{marginRight:'6px'}}/>;
    }
  };

  if (loading) {
    return (
      <div className="dashboard-container" style={{ textAlign: "center", marginTop: "4rem" }}>
        <Loader2 className="spin-icon" size={40} style={{ color: "var(--primary)" }} />
        <p style={{ marginTop: "1rem", color: "var(--text-muted)" }}>Loading Analytics...</p>
      </div>
    );
  }

  if (!analytics) return (
    <div className="dashboard-container">
      <div className="empty-state">No data available.</div>
    </div>
  );

  return (
    <div className="dashboard-container">
      
      {/* HEADER */}
      <div className="dashboard-header" style={{ alignItems: "center" }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button 
            className="secondary-btn" 
            onClick={() => navigate("/admin-dashboard")}
            style={{ padding: "8px 12px", border: "1px solid var(--border)", borderRadius: "8px" }}
            title="Back to Dashboard"
          >
            <ArrowLeft size={20} /> Back
          </button>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.8rem" }}>Admin Analytics</h1>
            <p className="subtitle" style={{ margin: "4px 0 0 0" }}>Overview of system performance and submissions.</p>
          </div>
        </div>
      </div>

      {/* STATS GRID */}
      <section className="stats-grid">
        
        {/* Total Papers */}
        <div className="stat-card blue">
          <div className="stat-top">
            <div className="stat-icon-wrapper">
              <FileText size={22} />
            </div>
            <span className="stat-trend">Total</span>
          </div>
          <div className="stat-middle">
            <span className="stat-value">{analytics.total_papers}</span>
            <span className="stat-label">Total Papers</span>
          </div>
          <div className="progress-bg"><div className="progress-fill" style={{ width: '100%', background: '#3b82f6' }}></div></div>
        </div>

        {/* Active Reviewers */}
        <div className="stat-card green">
          <div className="stat-top">
            <div className="stat-icon-wrapper">
              <Users size={22} />
            </div>
            <span className="stat-trend text-green-600">Active</span>
          </div>
          <div className="stat-middle">
            <span className="stat-value">{analytics.total_reviewers}</span>
            <span className="stat-label">Reviewers</span>
          </div>
          <div className="progress-bg"><div className="progress-fill" style={{ width: '100%', background: '#10b981' }}></div></div>
        </div>

        {/* Reviews Completed */}
        <div className="stat-card orange">
          <div className="stat-top">
            <div className="stat-icon-wrapper">
              <MessageSquare size={22} />
            </div>
            <span className="stat-trend">Activity</span>
          </div>
          <div className="stat-middle">
            <span className="stat-value">{analytics.total_reviews}</span>
            <span className="stat-label">Reviews Completed</span>
          </div>
          <div className="progress-bg"><div className="progress-fill" style={{ width: '100%', background: '#f59e0b' }}></div></div>
        </div>

        {/* Avg Reviews */}
        <div className="stat-card" style={{ borderColor: '#d8b4fe' }}>
          <div className="stat-top">
            <div className="stat-icon-wrapper" style={{ background: '#f3e8ff', color: '#9333ea' }}>
              <Activity size={22} />
            </div>
            <span className="stat-trend" style={{ color: '#9333ea', background: '#f3e8ff' }}>Average</span>
          </div>
          <div className="stat-middle">
            <span className="stat-value">
              {Number.isFinite(analytics.avg_reviews_per_paper)
                ? analytics.avg_reviews_per_paper.toFixed(2)
                : "0.00"}
            </span>
            <span className="stat-label">Reviews / Paper</span>
          </div>
          <div className="progress-bg"><div className="progress-fill" style={{ width: '100%', background: '#9333ea' }}></div></div>
        </div>

      </section>

      {/* STATUS DISTRIBUTION TABLE */}
      <div className="card table-card" style={{ marginTop: '2rem' }}>
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <BarChart2 size={20} className="text-primary" />
            <h3>Papers by Status</h3>
          </div>
        </div>

        <div className="table-responsive">
          <table className="custom-table">
            <thead>
              <tr>
                <th style={{ width: "30%" }}>Status</th>
                <th style={{ width: "50%" }}>Distribution</th>
                <th style={{ width: "20%", textAlign: "right" }}>Count</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(analytics.papers_by_status).map(([status, count]) => {
                const percent = getPercentage(count);
                return (
                  <tr key={status}>
                    <td>
                      <span className={`status-badge ${getStatusColor(status)}`}>
                        {getStatusIcon(status)}
                        {status}
                      </span>
                    </td>
                    <td style={{ verticalAlign: 'middle' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ flex: 1, height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                          <div 
                            style={{ 
                              height: '100%', 
                              width: `${percent}%`, 
                              background: 'var(--primary)', 
                              borderRadius: '4px',
                              transition: 'width 0.5s ease-out'
                            }} 
                          />
                        </div>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', width: '35px' }}>
                          {percent}%
                        </span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right", fontWeight: "600", fontSize: "1rem" }}>
                      {count}
                    </td>
                  </tr>
                );
              })}
              
              {Object.keys(analytics.papers_by_status).length === 0 && (
                <tr>
                  <td colSpan="3" style={{ textAlign: "center", padding: "2rem", color: "var(--text-muted)" }}>
                    No paper data available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}

export default AdminAnalytics;

