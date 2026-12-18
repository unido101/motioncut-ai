
"use client";

import { useState } from "react";
import {
  Sparkles,
  LoaderCircle,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

type Props = {
  projectId: string;
  initialStatus?: string;
  initialAnalysis?: any;
};

export default function AnalyzeProjectButton({
  projectId,
  initialStatus = "pending",
  initialAnalysis = null,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(initialStatus);
  const [analysis, setAnalysis] = useState(initialAnalysis);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);

  async function analyze() {
    setLoading(true);
    setError("");
    setStatus("processing");

    try {
      const { data, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError || !data.session) {
        throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${data.session.access_token}`,
        },
        body: JSON.stringify({ projectId }),
      });

const responseText = await response.text();

let result;

try {
  result = JSON.parse(responseText);
} catch {
  console.error("API returned non-JSON response:", {
    status: response.status,
    body: responseText.slice(0, 1500),
  });

  throw new Error(
    `API Analyze error (${response.status}). Server tidak mengembalikan JSON. Periksa Vercel Logs.`
  );
}

if (!response.ok || !result.success) {
  throw new Error(
    result.error || `Analisis gagal dengan status ${response.status}`
  );
}

      setAnalysis(result.analysis);
      setStatus("completed");
      setExpanded(true);

    } catch (err) {
      setStatus("failed");
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="analysis-widget">
      <div className="analysis-actions">
        <button
          className="analyze-button"
          onClick={analyze}
          disabled={loading}
        >
          {loading ? (
            <LoaderCircle size={14} className="spin" />
          ) : (
            <Sparkles size={14} />
          )}

          {loading
            ? "Analyzing..."
            : status === "completed"
              ? "Analyze again"
              : "Analyze video"}
        </button>

        {status === "completed" && analysis && (
          <button
            className="analysis-expand"
            onClick={() => setExpanded(!expanded)}
            title="View analysis"
          >
            {expanded ? (
              <ChevronUp size={15} />
            ) : (
              <ChevronDown size={15} />
            )}
          </button>
        )}
      </div>

      {loading && (
        <div className="analysis-message">
          <LoaderCircle size={13} className="spin" />
          Gemini sedang membaca video, audio, dan menyusun editing plan.
        </div>
      )}

      {error && (
        <div className="analysis-error">
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {status === "completed" && analysis && expanded && (
        <div className="analysis-result">
          <div className="analysis-success">
            <CheckCircle2 size={15} />
            AI analysis completed
          </div>

          <h3>{analysis.overview?.title || "Video analysis"}</h3>

          <p className="analysis-summary">
            {analysis.overview?.summary}
          </p>

          <div className="analysis-stats">
            <div>
              <b>{analysis.transcript?.length || 0}</b>
              <span>Transcript</span>
            </div>
            <div>
              <b>{analysis.subtitles?.length || 0}</b>
              <span>Subtitles</span>
            </div>
            <div>
              <b>{analysis.motion_graphics?.length || 0}</b>
              <span>Motion</span>
            </div>
            <div>
              <b>{analysis.b_roll?.length || 0}</b>
              <span>B-roll</span>
            </div>
          </div>

          <h4>Hook</h4>
          <p>{analysis.hook?.transcript || "Tidak terdeteksi"}</p>

          <h4>Editing direction</h4>
          <p>{analysis.final_editing_notes?.overall_direction || "-"}</p>

          <h4>Subtitle preview</h4>
          <div className="subtitle-preview">
            {(analysis.subtitles || []).slice(0, 8).map(
              (item: any, index: number) => (
                <div key={index} className="subtitle-item">
                  <span>
                    {Number(item.start || 0).toFixed(1)}s
                  </span>
                  <b>{item.text}</b>
                </div>
              )
            )}
          </div>

          <h4>B-roll recommendations</h4>
          {(analysis.b_roll || []).slice(0, 5).map(
            (item: any, index: number) => (
              <div key={index} className="broll-item">
                <b>{item.search_query}</b>
                <span>{item.visual_description}</span>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
