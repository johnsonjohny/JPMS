// Simple note: Profile page where users can update basic account details.
import React, { useEffect, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "../styles/dashboard.css";
import { 
  User, 
  Lock, 
  Save, 
  ArrowLeft, 
  CheckCircle, 
  AlertCircle,
  Mail, 
  Loader2,
  Shield,
  Eye,
  EyeOff,
  Image,
  Trash2
} from "lucide-react";

export default function Profile() {
  const navigate = useNavigate();
  const roleFromStorage = localStorage.getItem("role");
  
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(""); 
  const [role, setRole] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState("");
  const [expertiseKeywords, setExpertiseKeywords] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  
  // UI States
  const [message, setMessage] = useState({ type: "", text: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Fetch Profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await axios.get("https://jpms-2.onrender.com/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });

        setFullName(res.data.full_name);
        setEmail(res.data.email); 
        setRole(res.data.role || "");
        setIsActive(Boolean(res.data.is_active));
        setExpertiseKeywords(res.data.expertise_keywords || "");
        setProfilePicture(res.data.profile_picture || "");
      } catch (err) {
        setMessage({ type: "error", text: "Failed to load profile data." });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  // Handle Update
  const handleUpdate = async (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });
    setSaving(true);

    try {
      const token = localStorage.getItem("token");

      await axios.put(
        "https://jpms-2.onrender.com/auth/me",
        {
          full_name: fullName,
          password: password || null, // Only send password if user typed something
          expertise_keywords: role === "REVIEWER" ? expertiseKeywords : null,
          // Send empty string when removed so backend persists the removal.
          profile_picture: profilePicture
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      setMessage({ type: "success", text: "Profile updated successfully!" });
      setPassword(""); // Clear password field for security
    } catch (err) {
      setMessage({ type: "error", text: "Update failed. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const handleProfilePictureChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage({ type: "error", text: "Please select an image file." });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: "error", text: "Image must be 2MB or smaller." });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setProfilePicture(typeof reader.result === "string" ? reader.result : "");
      setMessage({ type: "", text: "" });
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return (
      <div className="dashboard-container" style={{ textAlign: "center", marginTop: "4rem" }}>
        <Loader2 className="spin-icon" size={40} style={{ color: "var(--primary)" }} />
        <p style={{ marginTop: "1rem", color: "var(--text-muted)" }}>Loading Profile...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      
      {/* Centered Wrapper for Alignment */}
      <div className="profile-page-shell">

        {/* Header */}
        <div className="dashboard-header profile-page-header">
          <div className="profile-page-header-left">
            <button 
              onClick={() => {
                const target =
                  roleFromStorage === "REVIEWER"
                    ? "/reviewer-dashboard"
                    : roleFromStorage === "ADMIN"
                    ? "/admin-dashboard"
                    : "/author-dashboard";
                navigate(target);
              }} 
              className="secondary-btn"
              id="profile-back-btn"
              title="Back to Dashboard"
            >
              <ArrowLeft size={20} /> Back
            </button>
            <div>
              <h1>Edit Profile</h1>
              <p className="subtitle profile-page-subtitle">Update your personal details.</p>
            </div>
          </div>
        </div>

        {/* Profile Summary */}
        <div className="card profile-hero">
          <div className="profile-hero-left">
            <div className="profile-avatar">
              {profilePicture ? (
                <img src={profilePicture} alt="Profile" className="profile-avatar-img" />
              ) : (
                fullName?.charAt(0).toUpperCase() || "U"
              )}
            </div>
            <div>
              <div className="profile-name">{fullName || "User"}</div>
              <div className="profile-email">{email}</div>
            </div>
          </div>
          <div className="profile-hero-right">
            <span className="profile-pill">
              <Shield size={14} /> {role || "AUTHOR"}
            </span>
            <span className={`profile-pill ${isActive ? "active" : "inactive"}`}>
              <span className="status-dot-sm"></span>
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Main Form Card */}
        <div className="card profile-form-card">

          {/* Success/Error Alerts */}
          {message.text && (
            <div className={`profile-alert ${message.type === "error" ? "error" : "success"}`}>
              {message.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
              <span>{message.text}</span>
            </div>
          )}

          <form onSubmit={handleUpdate}>
            <div className="form-group">
              <label className="form-label">Profile Picture</label>
              <div className="profile-upload-row">
                <div className="profile-upload-preview">
                  {profilePicture ? (
                    <img src={profilePicture} alt="Preview" className="profile-upload-preview-img" />
                  ) : (
                    <span>{fullName?.charAt(0).toUpperCase() || "U"}</span>
                  )}
                </div>
                <div className="profile-upload-actions">
                  <label className="secondary-btn profile-upload-btn">
                    <Image size={16} /> Choose Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePictureChange}
                      style={{ display: "none" }}
                    />
                  </label>
                  {profilePicture && (
                    <button
                      type="button"
                      className="secondary-btn profile-remove-btn"
                      onClick={() => setProfilePicture("")}
                    >
                      <Trash2 size={16} /> Remove
                    </button>
                  )}
                  <p className="form-hint profile-form-hint-inline">
                    JPG, PNG, WEBP up to 2MB.
                  </p>
                </div>
              </div>
            </div>
            
            {/* Full Name */}
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <div className="input-wrapper">
                <User className="input-icon" size={18} />
                <input
                  type="text"
                  className="form-input with-icon"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Email (Read Only) */}
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div className="input-wrapper">
                <Mail className="input-icon" size={18} style={{ color: "#94a3b8" }} />
                <input
                  type="email"
                  className="form-input with-icon"
                  value={email}
                  disabled
                  id="profile-email-readonly"
                />
              </div>
              <p className="form-hint profile-form-hint">
                Email address cannot be changed.
              </p>
            </div>

            {/* Password */}
            <div className="form-group">
              <label className="form-label">New Password</label>
              <div className="input-wrapper">
                <Lock className="input-icon" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  className="form-input with-icon"
                  placeholder="Leave blank to keep current password"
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

            {role === "REVIEWER" && (
              <div className="form-group">
                <label className="form-label">Reviewer Expertise Keywords</label>
                <div className="input-wrapper">
                  <User className="input-icon" size={18} />
                  <input
                    type="text"
                    className="form-input with-icon"
                    placeholder="e.g., machine learning, computer vision, NLP"
                    value={expertiseKeywords}
                    onChange={(e) => setExpertiseKeywords(e.target.value)}
                  />
                </div>
                <p className="form-hint profile-form-hint">
                  Separate keywords with commas.
                </p>
              </div>
            )}

            {/* Submit Button */}
            <div className="form-actions profile-form-actions">
              <button type="submit" className="primary-btn profile-save-btn" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="spin-icon" size={18} /> Saving...
                  </>
                ) : (
                  <>
                    <Save size={18} /> Update Profile
                  </>
                )}
              </button>
            </div>

          </form>
        </div>
      </div>
    </div>
  );
}

