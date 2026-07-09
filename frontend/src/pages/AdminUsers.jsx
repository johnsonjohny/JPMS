// Simple note: Admin page for listing users and toggling account status.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import {
  User,
  Mail,
  Shield,
  Trash2,
  Power,
  ArrowLeft,
  Search,
  Loader2,
  CheckCircle,
  XCircle,
  AlertCircle,
  Activity,
  ClipboardCheck,
  TimerOff,
} from "lucide-react";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [userToDelete, setUserToDelete] = useState(null);
  const [deletePending, setDeletePending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviewerWorkload, setReviewerWorkload] = useState([]);
  const [workloadLoading, setWorkloadLoading] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem("token");
  const workloadOnly = new URLSearchParams(location.search).get("view") === "workload";

  // ================= FETCH USERS =================
  const fetchUsers = async () => {
    try {
      const res = await axios.get("https://jpms-2.onrender.com/admin/users", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(res.data);
      setFilteredUsers(res.data);
    } catch {
      setUsers([]);
      setFilteredUsers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    if (!workloadOnly) {
      setReviewerWorkload([]);
      setWorkloadLoading(false);
      return;
    }

    const fetchWorkload = async () => {
      try {
        const res = await axios.get("https://jpms-2.onrender.com/admin/reviewer-workload", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setReviewerWorkload(res.data || []);
      } catch {
        setReviewerWorkload([]);
      } finally {
        setWorkloadLoading(false);
      }
    };

    fetchWorkload();
  }, [token, workloadOnly]);

  useEffect(() => {
    if (location.hash !== "#reviewer-workload") return;
    if (workloadLoading) return;
    const target = document.getElementById("reviewer-workload");
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [location.hash, workloadLoading]);

  // ================= SEARCH FILTER =================
  useEffect(() => {
    const q = searchQuery.toLowerCase();
    setFilteredUsers(
      users.filter(
        (u) =>
          (roleFilter === "ALL" || u.role === roleFilter) &&
          (
            u.full_name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q) ||
            u.role.toLowerCase().includes(q)
          )
      )
    );
  }, [roleFilter, searchQuery, users]);

  // ================= TOGGLE ACTIVE STATUS =================
  const toggleStatus = async (user) => {
    try {
      await axios.put(
        `https://jpms-2.onrender.com/admin/users/${user.user_id}/status`,
        null,
        {
          params: { is_active: !user.is_active }, // ✅ BOOLEAN (FIX)
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      // Optimistic UI update
      const updated = users.map((u) =>
        u.user_id === user.user_id
          ? { ...u, is_active: !u.is_active }
          : u
      );

      setUsers(updated);
      setFilteredUsers(updated);
    } catch (err) {
      alert("Failed to update user status");
    }
  };

  // ================= DELETE USER =================
  const deleteUser = async () => {
    if (!userToDelete) return;

    setDeletePending(true);
    try {
      await axios.delete(`https://jpms-2.onrender.com/admin/users/${userToDelete.user_id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const remaining = users.filter((u) => u.user_id !== userToDelete.user_id);
      setUsers(remaining);
      setFilteredUsers(remaining);
      setUserToDelete(null);
    } catch (err) {
      alert("Failed to delete user");
    } finally {
      setDeletePending(false);
    }
  };

  // ================= ROLE BADGE STYLE =================
  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case "ADMIN":
        return { background: "#f3e8ff", color: "#7e22ce" };
      case "REVIEWER":
        return { background: "#dcfce7", color: "#15803d" };
      default:
        return { background: "#eff6ff", color: "#1d4ed8" };
    }
  };

  const getInitials = (name) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  };

  const workloadTotals = reviewerWorkload.reduce(
    (acc, r) => {
      acc.pending += Number(r.pending || 0);
      acc.completed += Number(r.completed || 0);
      acc.overdue += Number(r.overdue || 0);
      acc.total += Number(r.total_assigned || 0);
      return acc;
    },
    { pending: 0, completed: 0, overdue: 0, total: 0 }
  );

  const workloadCompletionRate =
    workloadTotals.total > 0
      ? Math.round((workloadTotals.completed / workloadTotals.total) * 100)
      : 0;
  const activeCount = users.filter(u => u.is_active).length;
  const inactiveCount = users.filter(u => !u.is_active).length;
  const adminCount = users.filter(u => u.role === "ADMIN").length;
  const reviewerCount = users.filter(u => u.role === "REVIEWER").length;
  const authorCount = users.filter(u => u.role === "AUTHOR").length;
  const activeRate = users.length > 0 ? Math.round((activeCount / users.length) * 100) : 0;
  const roleFilters = ["ALL", "ADMIN", "REVIEWER", "AUTHOR"];

  // ================= LOADING =================
  if (loading) {
    return (
      <div className="dashboard-container" style={{ textAlign: "center", marginTop: "4rem" }}>
        <Loader2 className="spin-icon" size={40} />
        <p>Loading users...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container admin-users-page">

      {/* HEADER */}
      <div className="dashboard-header admin-users-header admin-users-hero">
        <div className="admin-users-title-row">
          <button className="secondary-btn" onClick={() => navigate("/admin-dashboard")}>
            <ArrowLeft size={18} /> Back
          </button>
          <div>
            <div className="admin-users-eyebrow">Access Control</div>
            <h1>{workloadOnly ? "Reviewer Workload" : "Manage Users"}</h1>
            <p className="subtitle">
              {workloadOnly ? "Reviewer assignment load, completion, and overdue pressure" : "Activate, deactivate, or remove users"}
            </p>
          </div>
        </div>
        {!workloadOnly && (
          <div className="admin-users-health">
            <span>{activeRate}% active</span>
            <strong>{filteredUsers.length}</strong>
            <small>visible users</small>
          </div>
        )}
      </div>

      {!workloadOnly && (
        <>
          {/* STATS */}
          <section className="stats-grid admin-users-stats">
            <div className="stat-card blue">
              <div className="stat-top">
                <div className="stat-icon-wrapper"><User size={20} /></div>
                <span className="stat-trend">Total</span>
              </div>
              <div className="stat-middle">
                <span className="stat-value">{users.length}</span>
                <span className="stat-label">Users</span>
              </div>
              <div className="progress-bg"><div className="progress-fill" style={{ width: "100%", background: "#3b82f6" }} /></div>
            </div>
            <div className="stat-card green">
              <div className="stat-top">
                <div className="stat-icon-wrapper"><CheckCircle size={20} /></div>
                <span className="stat-trend text-green-600">Active</span>
              </div>
              <div className="stat-middle">
                <span className="stat-value">{activeCount}</span>
                <span className="stat-label">Active Users</span>
              </div>
              <div className="progress-bg"><div className="progress-fill" style={{ width: `${activeRate}%`, background: "#10b981" }} /></div>
            </div>
            <div className="stat-card orange">
              <div className="stat-top">
                <div className="stat-icon-wrapper"><XCircle size={20} /></div>
                <span className="stat-trend">Inactive</span>
              </div>
              <div className="stat-middle">
                <span className="stat-value">{inactiveCount}</span>
                <span className="stat-label">Inactive Users</span>
              </div>
              <div className="progress-bg"><div className="progress-fill" style={{ width: `${users.length ? Math.round((inactiveCount / users.length) * 100) : 0}%`, background: "#f59e0b" }} /></div>
            </div>
            <div className="stat-card admin-role-card">
              <div className="stat-top">
                <div className="stat-icon-wrapper admin-role-icon"><Shield size={20} /></div>
                <span className="stat-trend admin-role-trend">Roles</span>
              </div>
              <div className="stat-middle user-role-breakdown">
                <span>Admins <strong>{adminCount}</strong></span>
                <span>Reviewers <strong>{reviewerCount}</strong></span>
                <span>Authors <strong>{authorCount}</strong></span>
              </div>
              <div className="progress-bg"><div className="progress-fill admin-role-progress" style={{ width: "100%" }} /></div>
            </div>
          </section>

          {/* SEARCH */}
          <div className="card user-toolbar">
            <div className="user-search">
              <Search className="search-icon" size={18} />
              <input
                className="form-input"
                placeholder="Search by name, email, or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="user-filter-group" aria-label="Filter users by role">
              {roleFilters.map((role) => (
                <button
                  key={role}
                  className={`user-filter-chip ${roleFilter === role ? "active" : ""}`}
                  onClick={() => setRoleFilter(role)}
                  type="button"
                >
                  {role === "ALL" ? "All" : role.toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* USERS TABLE */}
          <div className="card table-card">
            <div className="user-table-head">
              <div>
                <h3>User Directory</h3>
                <p className="table-meta">
                  {filteredUsers.length} of {users.length} users match the current view
                </p>
              </div>
              <div className="user-directory-count">
                <User size={16} />
                {filteredUsers.length}
              </div>
            </div>
            <div className="table-responsive">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.user_id} className={!u.is_active ? "row-muted" : ""}>
                      <td>
                        <div className="user-cell">
                          <div className="user-avatar">{getInitials(u.full_name)}</div>
                          <div className="user-meta">
                            <strong>{u.full_name}</strong>
                            <span className="user-sub">ID: {u.user_id}</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="user-email">
                          <Mail size={14} />
                          <span>{u.email}</span>
                        </div>
                      </td>

                      <td>
                        <span
                          className="status-badge"
                          style={getRoleBadgeStyle(u.role)}
                        >
                          <Shield size={12} /> {u.role}
                        </span>
                      </td>

                      <td>
                        {u.is_active ? (
                          <span className="status-badge status-green">
                            <CheckCircle size={12} /> Active
                          </span>
                        ) : (
                          <span className="status-badge status-red">
                            <XCircle size={12} /> Inactive
                          </span>
                        )}
                      </td>

                      <td className="text-right">
                        <div className="user-actions">
                          <button
                            className={`action-pill ${u.is_active ? "danger" : "success"}`}
                            onClick={() => toggleStatus(u)}
                            title={u.is_active ? "Deactivate" : "Activate"}
                          >
                            <Power size={16} />
                            {u.is_active ? "Deactivate" : "Activate"}
                          </button>

                          <button
                            className="action-pill ghost"
                            onClick={() => setUserToDelete(u)}
                            title="Delete User"
                          >
                            <Trash2 size={16} />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan="5" className="user-empty-cell">
                        <AlertCircle size={36} />
                        <p>No users found</p>
                        <span>Try a different search or role filter.</span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {workloadOnly && (
        <div id="reviewer-workload" className="card table-card">
          <div className="card-header workload-header">
            <div>
              <h3>Reviewer Workload</h3>
              <p className="table-meta">
                Live reviewer load, completion, and overdue pressure
              </p>
            </div>
          </div>
          {workloadLoading ? (
            <div className="empty-state">
              <Loader2 className="spin-icon" size={32} />
              <p>Loading workload...</p>
            </div>
          ) : reviewerWorkload.length === 0 ? (
            <div className="empty-state">
              <AlertCircle size={36} />
              <p>No reviewer workload data.</p>
            </div>
          ) : (
            <div className="workload-section">
              <div className="workload-summary-grid">
                <div className="workload-kpi pending">
                  <div className="workload-kpi-top">
                    <span className="workload-kpi-label">Pending</span>
                    <Activity size={16} />
                  </div>
                  <div className="workload-kpi-value">{workloadTotals.pending}</div>
                </div>

                <div className="workload-kpi complete">
                  <div className="workload-kpi-top">
                    <span className="workload-kpi-label">Completed</span>
                    <ClipboardCheck size={16} />
                  </div>
                  <div className="workload-kpi-value">{workloadTotals.completed}</div>
                </div>

                <div className="workload-kpi overdue">
                  <div className="workload-kpi-top">
                    <span className="workload-kpi-label">Overdue</span>
                    <TimerOff size={16} />
                  </div>
                  <div className="workload-kpi-value">{workloadTotals.overdue}</div>
                </div>

                <div className="workload-kpi neutral">
                  <div className="workload-kpi-top">
                    <span className="workload-kpi-label">Completion Rate</span>
                    <CheckCircle size={16} />
                  </div>
                  <div className="workload-kpi-value">{workloadCompletionRate}%</div>
                </div>
              </div>

              <div className="workload-card-grid">
                {reviewerWorkload.map((r) => {
                  const total = Number(r.total_assigned || 0);
                  const completed = Number(r.completed || 0);
                  const pending = Number(r.pending || 0);
                  const overdue = Number(r.overdue || 0);

                  const completedPct = total > 0 ? Math.round((completed / total) * 100) : 0;
                  const pendingPct = total > 0 ? Math.round((pending / total) * 100) : 0;
                  const overduePct = total > 0 ? Math.round((overdue / total) * 100) : 0;

                  return (
                    <article className={`workload-card ${!r.is_active ? "inactive" : ""}`} key={r.user_id}>
                      <div className="workload-card-head">
                        <div className="workload-user">
                          <div className="user-avatar">{getInitials(r.full_name)}</div>
                          <div className="workload-user-meta">
                            <strong>{r.full_name}</strong>
                            <span>{r.email}</span>
                          </div>
                        </div>
                        {!r.is_active && (
                          <span className="status-badge status-red">Inactive</span>
                        )}
                      </div>

                      <div className="workload-metrics">
                        <div>
                          <span className="metric-label">Total</span>
                          <strong>{total}</strong>
                        </div>
                        <div>
                          <span className="metric-label">Pending</span>
                          <strong>{pending}</strong>
                        </div>
                        <div>
                          <span className="metric-label">Completed</span>
                          <strong>{completed}</strong>
                        </div>
                        <div>
                          <span className="metric-label">Overdue</span>
                          <strong className={overdue > 0 ? "metric-overdue" : ""}>{overdue}</strong>
                        </div>
                      </div>

                      <div className="workload-bars">
                        <div className="workload-bar-row">
                          <span>Completed</span>
                          <span>{completedPct}%</span>
                        </div>
                        <div className="workload-bar-track">
                          <div className="workload-bar-fill completed" style={{ width: `${completedPct}%` }} />
                        </div>

                        <div className="workload-bar-row">
                          <span>Pending</span>
                          <span>{pendingPct}%</span>
                        </div>
                        <div className="workload-bar-track">
                          <div className="workload-bar-fill pending" style={{ width: `${pendingPct}%` }} />
                        </div>

                        <div className="workload-bar-row">
                          <span>Overdue</span>
                          <span>{overduePct}%</span>
                        </div>
                        <div className="workload-bar-track">
                          <div className="workload-bar-fill overdue" style={{ width: `${overduePct}%` }} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {userToDelete && (
        <div className="modal-overlay" onClick={() => !deletePending && setUserToDelete(null)}>
          <div
            className="modal-content admin-delete-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>Delete User</h3>
                <p className="subtitle">This action permanently removes the account.</p>
              </div>
              <button
                className="close-btn"
                onClick={() => setUserToDelete(null)}
                disabled={deletePending}
              >
                <XCircle size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="admin-delete-panel">
                <div className="admin-delete-icon">
                  <Trash2 size={20} />
                </div>
                <div>
                  <strong>Are you sure you want to delete this user?</strong>
                  <p>
                    <span>{userToDelete.full_name}</span>
                    <span className="admin-delete-email">{userToDelete.email}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="secondary-btn"
                onClick={() => setUserToDelete(null)}
                disabled={deletePending}
              >
                Cancel
              </button>
              <button
                className="action-pill danger admin-delete-confirm"
                onClick={deleteUser}
                disabled={deletePending}
              >
                {deletePending ? <Loader2 className="spin-icon" size={16} /> : <Trash2 size={16} />}
                {deletePending ? "Deleting..." : "Delete User"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

