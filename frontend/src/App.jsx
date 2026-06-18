// Simple note: Main route map that switches pages based on URL and user role.
import { Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Home from "./pages/Home";
import AuthorDashboard from "./pages/AuthorDashboard";
import ReviewerDashboard from "./pages/ReviewerDashboard";
import ReviewerPapers from "./pages/ReviewerPapers";
import ReviewerViewPaper from "./pages/ReviewerViewPaper";
import SubmitPaper from "./pages/SubmitPaper";
import MyPapers from "./pages/MyPapers";
import Profile from "./pages/Profile";
import ReviewerSubmitReview from "./pages/ReviewerSubmitReview";
import AuthorTimeline from "./pages/AuthorTimeline";

import AdminDashboard from "./pages/AdminDashboard";
import AdminAnalytics from "./pages/AdminAnalytics";
import AdminUsers from "./pages/AdminUsers";
import AdminReport from "./pages/AdminReport";

import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      {/* Author routes */}
      <Route
        path="/author-dashboard"
        element={
          <ProtectedRoute role="AUTHOR">
            <AuthorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
  path="/reviewer/review/:paperId"
  element={
    <ProtectedRoute role="REVIEWER">
      <ReviewerSubmitReview />
    </ProtectedRoute>
  }
/>
      <Route
        path="/submit"
        element={
          <ProtectedRoute role="AUTHOR">
            <SubmitPaper />
          </ProtectedRoute>
        }
      />

      <Route
        path="/my-papers"
        element={
          <ProtectedRoute role="AUTHOR">
            <MyPapers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/author-timeline"
        element={
          <ProtectedRoute role="AUTHOR">
            <AuthorTimeline />
          </ProtectedRoute>
        }
      />

      {/* Reviewer routes */}
      <Route
        path="/reviewer-dashboard"
        element={
          <ProtectedRoute role="REVIEWER">
            <ReviewerDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/reviewer/papers"
        element={
          <ProtectedRoute role="REVIEWER">
            <ReviewerPapers />
          </ProtectedRoute>
        }
      />

      <Route
        path="/reviewer/paper/:paperId"
        element={
          <ProtectedRoute role="REVIEWER">
            <ReviewerViewPaper />
          </ProtectedRoute>
        }
      />

      {/* Admin routes */}
      <Route
        path="/admin-dashboard"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin-analytics"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminAnalytics />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin-users"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminUsers />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin-report"
        element={
          <ProtectedRoute role="ADMIN">
            <AdminReport />
          </ProtectedRoute>
        }
      />

      {/* Common profile */}
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Profile />
          </ProtectedRoute>
        }
      />

      {/* Default redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;

