"use client";
import { useState } from "react";
import { Share2, Check } from "lucide-react";
export default function Share({ name }) {
  const [status, set] = useState("");
  async function share() {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: name + " · Saarthi", url });
      else {
        await navigator.clipboard.writeText(url);
        set("Link copied");
        setTimeout(() => set(""), 3000);
      }
    } catch (e) {
      if (e.name !== "AbortError") set("Copy URL from browser");
    }
  }
  return (
    <button className="textbtn" onClick={share} aria-live="polite">
      {status ? <Check size={17} /> : <Share2 size={17} />}
      {status || "Share profile"}
    </button>
  );
}
