// Simple note: Shared Axios setup for API requests and auth headers.
import axios from "axios";

const api = axios.create({
  baseURL: "https://jpms-2.onrender.com",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ================= REVIEWER APIs =================

// Dashboard stats
export const getReviewerDashboard = () =>
  api.get("/reviewer/dashboard");

// Assigned papers
export const getAssignedPapers = () =>
  api.get("/reviewer/assigned-papers");

// View assigned paper
export const viewAssignedPaper = (paperId) =>
  api.get(`/reviewer/view-paper/${paperId}`);

// Download paper PDF
export const downloadPaper = (paperId) =>
  api.get(`/reviewer/download-paper/${paperId}`, {
    responseType: "blob",
  });

export default api;

