import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  FileText,
  Users,
  Clock3,
  SearchCheck,
  BarChart3,
  UserCog,
  CheckCircle2,
  ClipboardList,
  MessageSquareText,
  FileCheck2,
  RefreshCw,
  BellRing
} from "lucide-react";
import JournalFlowLogo from "../components/JournalFlowLogo";
import "../styles/Home.css";

const roleRoutes = {
  ADMIN: "/admin-dashboard",
  REVIEWER: "/reviewer-dashboard",
  AUTHOR: "/author-dashboard",
};

export default function Home() {
  const role = localStorage.getItem("role");
  const token = localStorage.getItem("token");
  const dashboardRoute = token && roleRoutes[role] ? roleRoutes[role] : "/login";
  const canSubmit = token && role === "AUTHOR";
  const submitRoute = canSubmit ? "/submit" : token ? "/profile" : "/signup";
  const submitLabel = canSubmit ? "Submit Paper" : token ? "Manage Profile" : "Sign Up to Submit";

  const highlights = [
    { label: "Submission to Decision", value: "One workflow" },
    { label: "Reviewer Matching", value: "Keyword-based" },
    { label: "Role Access", value: "Admin, Author, Reviewer" },
  ];

  const workflow = [
    {
      icon: <FileText size={17} />,
      title: "1. Submit Manuscript",
      text: "Authors provide title, abstract, keywords, and PDF in a structured format.",
    },
    {
      icon: <SearchCheck size={17} />,
      title: "2. Match Reviewers",
      text: "Editors assign reviewers with relevant expertise and set clear deadlines.",
    },
    {
      icon: <Clock3 size={17} />,
      title: "3. Track Progress",
      text: "Review status, deadlines, and comments stay visible throughout evaluation.",
    },
    {
      icon: <BarChart3 size={17} />,
      title: "4. Finalize Decision",
      text: "Admins compare feedback and publish the final journal decision confidently.",
    },
  ];

  const platformDetails = [
    {
      icon: <ClipboardList size={18} />,
      title: "Structured Manuscript Intake",
      text: "Every submission keeps title, abstract, authors, keywords, PDF, and status together for a cleaner editorial queue.",
    },
    {
      icon: <BellRing size={18} />,
      title: "Reviewer Invitations",
      text: "Reviewers can accept or decline assignments before work begins, so editors can quickly reassign busy reviewers.",
    },
    {
      icon: <MessageSquareText size={18} />,
      title: "Scored Review Forms",
      text: "Reviewers submit comments, recommendations, and evaluation scores in one consistent review format.",
    },
    {
      icon: <RefreshCw size={18} />,
      title: "Revision Loop",
      text: "Authors can resubmit revised PDFs when editors request changes, and the review cycle can restart cleanly.",
    },
    {
      icon: <FileCheck2 size={18} />,
      title: "Decision History",
      text: "Final decisions and notes stay traceable for authors and admins after each editorial outcome.",
    },
    {
      icon: <BarChart3 size={18} />,
      title: "Reports and Analytics",
      text: "Admins can review submission counts, reviewer load, decision status, and downloadable reports.",
    },
  ];

  const statusDetails = [
    "Submitted papers enter the admin queue with keywords and author details.",
    "Assigned reviewers first respond to the invitation before accessing the PDF.",
    "Accepted reviews move into active work with deadlines and overdue tracking.",
    "Completed reviews become available for admin comparison and final decision.",
    "Accepted, rejected, and revision decisions are visible in author history.",
  ];

  return (
    <div className="home-shell">
      <div className="home-gradient-orb home-orb-left" />
      <div className="home-gradient-orb home-orb-right" />

      <header className="home-header">
        <div className="home-brand">
          <JournalFlowLogo size={24} />
        </div>
        <nav className="home-nav">
          <Link to="/login" className="home-nav-link">
            Login
          </Link>
          <Link to="/signup" className="home-nav-cta">
            Sign Up
          </Link>
        </nav>
      </header>

      <main className="home-main">
        <section className="home-hero">
          <p className="home-kicker">JournalFlow</p>
          <h1>Run your journal pipeline with clear submissions, fair reviews, and faster decisions.</h1>
          <p className="home-subtitle">
            JournalFlow gives editors, authors, and reviewers one coordinated workspace.
            From manuscript intake to final verdict, each step is traceable, deadline-aware,
            and built for academic review quality.
          </p>
          <div className="home-hero-actions">
            <Link to={dashboardRoute} className="home-primary-btn">
              Open Dashboard
              <ArrowRight size={16} />
            </Link>
            <Link to={submitRoute} className="home-secondary-btn">
              {submitLabel}
            </Link>
          </div>
          <div className="home-highlight-row">
            {highlights.map((item) => (
              <div key={item.label} className="home-highlight-chip">
                <strong>{item.value}</strong>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="home-feature-grid">
          <article className="home-card">
            <div className="home-card-icon">
              <FileText size={18} />
            </div>
            <h3>Keyword-Driven Submissions</h3>
            <p>Capture clean keywords at submission to guide reviewer matching and reporting.</p>
          </article>

          <article className="home-card">
            <div className="home-card-icon">
              <Users size={18} />
            </div>
            <h3>Independent Reviewer Matching</h3>
            <p>Suggest reviewers whose expertise overlaps with the paper while avoiding conflicts.</p>
          </article>

          <article className="home-card">
            <div className="home-card-icon">
              <ShieldCheck size={18} />
            </div>
            <h3>Editorial Control</h3>
            <p>Assign, track, and finalize decisions with clear status visibility for every paper.</p>
          </article>
        </section>

        <section className="home-workflow">
          <div className="home-section-head">
            <p className="home-section-kicker">How It Works</p>
            <h2>A practical review lifecycle for every role</h2>
          </div>
          <div className="home-workflow-grid">
            {workflow.map((step) => (
              <article key={step.title} className="home-step-card">
                <div className="home-step-icon">{step.icon}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-details">
          <div className="home-section-head">
            <p className="home-section-kicker">Platform Details</p>
            <h2>More than a submission form</h2>
          </div>
          <div className="home-detail-grid">
            {platformDetails.map((item) => (
              <article key={item.title} className="home-detail-card">
                <div className="home-detail-icon">{item.icon}</div>
                <div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="home-status-panel">
          <div className="home-status-copy">
            <p className="home-section-kicker">Status Tracking</p>
            <h2>Each manuscript has a visible path from upload to decision</h2>
            <p>
              Editors, reviewers, and authors see the right level of detail for their role,
              with fewer manual follow-ups and clearer next actions.
            </p>
          </div>
          <div className="home-status-list">
            {statusDetails.map((item) => (
              <div key={item} className="home-status-item">
                <CheckCircle2 size={17} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="home-roles">
          <div className="home-section-head">
            <p className="home-section-kicker">Role-Based Access</p>
            <h2>Designed for admins, authors, and reviewers</h2>
          </div>
          <div className="home-role-grid">
            <article className="home-role-card">
              <div className="home-card-icon"><UserCog size={18} /></div>
              <h3>For Admins</h3>
              <p>Manage users, assign reviewers, monitor workload, inspect feedback, and publish final decisions.</p>
            </article>
            <article className="home-role-card">
              <div className="home-card-icon"><FileText size={18} /></div>
              <h3>For Authors</h3>
              <p>Submit manuscripts, view timelines, resubmit revisions, and read decision history from one account.</p>
            </article>
            <article className="home-role-card">
              <div className="home-card-icon"><Users size={18} /></div>
              <h3>For Reviewers</h3>
              <p>Accept or decline invitations, open assigned PDFs, submit scored reviews, and revisit completed feedback.</p>
            </article>
          </div>
        </section>

        <section className="home-bottom-cta">
          <h2>Ready to streamline your journal process?</h2>
          <p>Start with account access, then assign your first review cycle in minutes.</p>
          <div className="home-hero-actions">
            <Link to="/signup" className="home-primary-btn">
              Create Account <ArrowRight size={16} />
            </Link>
            <Link to="/login" className="home-secondary-btn">Login</Link>
          </div>
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-footer-inner">
          <div className="home-footer-brand">
            <JournalFlowLogo size={18} />
          </div>
          <div className="home-footer-links">
            <Link to="/login">Login</Link>
            <Link to="/signup">Sign Up</Link>
            <Link to={submitRoute}>{submitLabel}</Link>
          </div>
          <p className="home-footer-copy">© {new Date().getFullYear()} JournalFlow. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
