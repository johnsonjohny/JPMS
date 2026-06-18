// Simple note: Review form page used by reviewers to submit decisions and scores.
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../services/api";

export default function ReviewerSubmitReview() {
  const { paperId } = useParams();
  const navigate = useNavigate();

  const [scores, setScores] = useState({
    originality: 3,
    quality: 3,
    clarity: 3,
    relevance: 3,
    contribution: 3,
  });

  const [comments, setComments] = useState("");
  const [recommendation, setRecommendation] = useState("Accept");
  const [loading, setLoading] = useState(false);

  const handleScoreChange = (e) => {
    setScores({ ...scores, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await api.post("/reviewer/submit-review", {
        paper_id: Number(paperId),
        scores,
        comments,
        recommendation,
      });

      alert("Review submitted successfully");
      navigate("/reviewer-dashboard");
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to submit review");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <h2>Submit Review</h2>

      <form onSubmit={handleSubmit}>

        {/* SCORE QUESTIONS */}
        {Object.keys(scores).map((key) => (
          <div key={key} className="form-group">
            <label>
              {key.charAt(0).toUpperCase() + key.slice(1)} (1–5)
            </label>
            <select
              name={key}
              value={scores[key]}
              onChange={handleScoreChange}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        ))}

        {/* COMMENTS */}
        <div className="form-group">
          <label>Comments for Author</label>
          <textarea
            rows="5"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            required
          />
        </div>

        {/* RECOMMENDATION */}
        <div className="form-group">
          <label>Final Recommendation</label>
          <select
            value={recommendation}
            onChange={(e) => setRecommendation(e.target.value)}
          >
            <option>Accept</option>
            <option>Minor Revision</option>
            <option>Major Revision</option>
            <option>Reject</option>
          </select>
        </div>

        <button disabled={loading} className="btn-primary">
          {loading ? "Submitting..." : "Submit Review"}
        </button>
      </form>
    </div>
  );
}

