// Simple note: Login page that authenticates users and stores access token.
import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "../styles/dashboard.css"; 
import { Mail, Lock, LogIn, AlertCircle, Eye, EyeOff, Loader2, KeyRound, X } from "lucide-react";
import JournalFlowLogo from "../components/JournalFlowLogo";

export default function Login() {
  const navigate = useNavigate();
  // State Management
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetOldPassword, setResetOldPassword] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setToast(null);

    try {
      const res = await axios.post(
        "https://jpms-2.onrender.com/auth/login",
        { email, password }
      );

      const { access_token, role } = res.data;

      // Save Auth Data
      localStorage.setItem("token", access_token);
      localStorage.setItem("role", role);

      // Role-Based Redirect
      const routes = {
        ADMIN: "/admin-dashboard",
        REVIEWER: "/reviewer-dashboard",
      };

      const target = routes[role] || "/author-dashboard";
      setToast({ type: "success", message: "Login successful! Redirecting..." });
      setTimeout(() => {
        navigate(target, { replace: true });
      }, 900);

    } catch (err) {
      const responseData = err.response?.data;
      const detail = responseData?.detail;

      if (Array.isArray(detail) && detail.length > 0) {
        const first = detail[0];
        const field = Array.isArray(first.loc) ? first.loc.slice(1).join(".") : "field";
        const message = first.msg || "Invalid input";
        const text = `${field}: ${message}`;
        setError(text);
        setToast({ type: "error", message: text });
      } else {
        const text = typeof detail === "string" ? detail : "Invalid email or password";
        setError(text);
        setToast({ type: "error", message: text });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setResetError("");

    if (!resetEmail || !resetOldPassword || !resetPassword) {
      setResetError("Email, old password, and new password are required.");
      return;
    }
    if (resetPassword !== resetConfirm) {
      setResetError("Passwords do not match.");
      return;
    }

    setResetLoading(true);
    try {
      await axios.post("https://jpms-2.onrender.com/auth/reset-password", {
        email: resetEmail,
        old_password: resetOldPassword,
        new_password: resetPassword,
      });

      setToast({ type: "success", message: "Password updated. You can now sign in." });
      setShowReset(false);
      setResetEmail("");
      setResetOldPassword("");
      setResetPassword("");
      setResetConfirm("");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setResetError(typeof detail === "string" ? detail : "Reset failed. Try again.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-card">
        {/* Header Section */}
        <div className="auth-header">
          <div className="auth-logo">
            <div className="logo-icon">
              <JournalFlowLogo showText={false} size={24} />
            </div>
          </div>
          <h2>Welcome Back</h2>
          <p>Enter your credentials to access your dashboard</p>
        </div>

        {toast && (
          <div className={`toast-notification ${toast.type}`}>
            <span>{toast.message}</span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="error-alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="auth-form">
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-container">
              <Mail className="field-icon" size={18} />
              <input
                type="email"
                placeholder="name@company.com"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-container">
              <Lock className="field-icon" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button 
                type="button" 
                className="toggle-password"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: "1rem" }}>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setShowReset(true)}
              style={{ padding: "6px 10px", fontSize: "0.8rem" }}
            >
              <KeyRound size={14} /> Forgot password
            </button>
          </div>

          <button 
            type="submit" 
            className="login-submit-btn" 
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="spinner" size={20} />
            ) : (
              "Sign In"
            )}
          </button>
        </form>

        {/* Footer Section */}
        <div className="auth-footer">
          <span>New here?</span>
          <Link to="/signup" className="signup-link">
            Create an account
          </Link>
        </div>
      </div>

      {showReset && (
        <div className="modal-overlay" onClick={() => setShowReset(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "480px" }}>
            <div className="modal-header">
              <div>
                <h3>Reset Password</h3>
                <p className="subtitle">Enter your email and new password.</p>
              </div>
              <button className="close-btn" onClick={() => setShowReset(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              {resetError && (
                <div className="error-alert" style={{ marginBottom: "12px" }}>
                  <AlertCircle size={18} />
                  <span>{resetError}</span>
                </div>
              )}
              <form onSubmit={handleResetPassword} className="auth-form">
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <div className="input-container">
                    <Mail className="field-icon" size={18} />
                    <input
                      type="email"
                      placeholder="name@company.com"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Old Password</label>
                  <div className="input-container">
                    <Lock className="field-icon" size={18} />
                    <input
                      type="password"
                      placeholder="Enter your current password"
                      required
                      value={resetOldPassword}
                      onChange={(e) => setResetOldPassword(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">New Password</label>
                  <div className="input-container">
                    <Lock className="field-icon" size={18} />
                    <input
                      type="password"
                      placeholder="Create a strong password"
                      required
                      value={resetPassword}
                      onChange={(e) => setResetPassword(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Confirm Password</label>
                  <div className="input-container">
                    <Lock className="field-icon" size={18} />
                    <input
                      type="password"
                      placeholder="Re-enter your new password"
                      required
                      value={resetConfirm}
                      onChange={(e) => setResetConfirm(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer" style={{ padding: 0, justifyContent: "flex-end" }}>
                  <button type="button" className="secondary-btn" onClick={() => setShowReset(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="primary-btn" disabled={resetLoading}>
                    {resetLoading ? <Loader2 className="spinner" size={18} /> : "Update Password"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

