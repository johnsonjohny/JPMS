import React from "react";
import logoSrc from "../assets/journalflow-logo.svg";

export default function JournalFlowLogo({
  showText = true,
  size = 22,
  text = "JournalFlow",
  className = "",
}) {
  return (
    <div
      className={className}
      style={{ display: "inline-flex", alignItems: "center", gap: "10px", lineHeight: 1 }}
    >
      <img
        src={logoSrc}
        alt="JournalFlow logo"
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: Math.max(6, Math.floor(size * 0.25)) }}
      />
      {showText && (
        <span style={{ fontWeight: 800, letterSpacing: "0.2px" }}>
          {text}
        </span>
      )}
    </div>
  );
}
