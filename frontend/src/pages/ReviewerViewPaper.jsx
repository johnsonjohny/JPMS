// Simple note: Page for reviewers to open and read the submitted paper file.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { viewAssignedPaper, downloadPaper } from "../services/api";

export default function ReviewerViewPaper() {
  const { paperId } = useParams();
  const [paper, setPaper] = useState(null);

  useEffect(() => {
    viewAssignedPaper(paperId).then((res) => {
      setPaper(res.data);
    });
  }, [paperId]);

  const handleDownload = async () => {
    const res = await downloadPaper(paperId);
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement("a");
    link.href = url;
    link.download = "paper.pdf";
    link.click();
  };

  if (!paper) return <p>Loading...</p>;

  return (
    <div className="container">
      <h2>{paper.title}</h2>

      <p><strong>Abstract:</strong></p>
      <p>{paper.abstract}</p>

      <p><strong>Keywords:</strong> {paper.keywords}</p>
      <p><strong>Invitation:</strong> {paper.invitation_status}</p>
      <p><strong>Status:</strong> {paper.review_status}</p>
      <p><strong>Deadline:</strong> {paper.deadline?.slice(0, 10)}</p>

      <div style={{ marginTop: "20px" }}>
        {paper.file_available ? (
          <button onClick={handleDownload}>
            Download PDF
          </button>
        ) : (
          <p>Accept this review invitation before downloading the PDF.</p>
        )}
      </div>
    </div>
  );
}

