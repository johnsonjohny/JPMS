// Simple note: Signup page to create a new user account by role.
import React, { useState } from "react";
import axios from "axios";
import { useNavigate, Link } from "react-router-dom";
import "../styles/dashboard.css"; 
import { User, Mail, Lock, Shield, UserPlus, AlertCircle, Loader2 } from "lucide-react";
import JournalFlowLogo from "../components/JournalFlowLogo";

export default function Signup() {
  const navigate = useNavigate();

  // State Management
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("AUTHOR");
  const [expertiseKeywords, setExpertiseKeywords] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const handleSignup = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    setToast(null);

    try {
      await axios.post("https://jpms-2.onrender.com/auth/signup", {
        full_name: fullName,
        email,
        password,
        role,
        expertise_keywords: role === "REVIEWER" ? expertiseKeywords : null
      });

      setToast({ type: "success", message: "Signup successful! Redirecting to login..." });
      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 900);

    } catch (err) {
      const responseData = err.response?.data;
      
      const detail = responseData?.detail;
      if (typeof detail === "string") {
        setError(detail);
        setToast({ type: "error", message: detail });
      } else if (Array.isArray(detail)) {
        const text = detail[0]?.msg || "Invalid input data";
        setError(text);
        setToast({ type: "error", message: text });
      } else {
        setError("Signup failed. Please try again.");
        setToast({ type: "error", message: "Signup failed. Please try again." });
      }
    } finally {
      setLoading(false);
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
          <h2>Create Account</h2>
          <p>Join us to start submitting and reviewing papers</p>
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

        <form onSubmit={handleSignup} className="auth-form">
          {/* Full Name */}
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <div className="input-container">
              <User className="field-icon" size={18} />
              <input
                type="text"
                placeholder="John Doe"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          </div>

          {/* Email */}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <div className="input-container">
              <Mail className="field-icon" size={18} />
              <input
                type="email"
                placeholder="john@example.com"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label">Password</label>
            <div className="input-container">
              <Lock className="field-icon" size={18} />
              <input
                type="password"
                placeholder="Create a strong password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {/* Role Selection */}
          <div className="form-group">
            <label className="form-label">Sign up as:</label>
            <div className="input-container">
              <Shield className="field-icon" size={18} />
              <select
                className="select-input"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              >
                <option value="AUTHOR">Author</option>
                <option value="REVIEWER">Reviewer</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
          </div>

          {role === "REVIEWER" && (
            <div className="form-group">
              <label className="form-label">Reviewer Expertise Keywords</label>
              <div className="input-container">
                <User className="field-icon" size={18} />
                <input
                  type="text"
                  placeholder="e.g., machine learning, computer vision, NLP"
                  value={expertiseKeywords}
                  onChange={(e) => setExpertiseKeywords(e.target.value)}
                />
              </div>
              <p className="form-hint" style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "6px" }}>
                Separate keywords with commas.
              </p>
            </div>
          )}

          <button type="submit" className="login-submit-btn" disabled={loading}>
            {loading ? <Loader2 className="spinner" size={20} /> : "Create Account"}
          </button>
        </form>

        <div className="auth-footer">
          <span>Already have an account?</span>
          <Link to="/login" className="signup-link">Log in</Link>
        </div>
      </div>
    </div>
  );
}

