
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Player } from "@remotion/player";
import { supabase } from "@/lib/supabase";
import { StorytellingVideo } from "@/components/motion/storytelling-video";
import {
  ArrowLeft,
  Sparkles,
  Play,
  LoaderCircle,
  Film,
  Captions,
  Layers,
  Volume2,
  Image as ImageIcon,
} from "lucide-react";

type ProjectData = {
  id: string;
  title: string;
  duration_seconds: number | null;
  aspect_ratio: string | null;
  video_url: string;
  analysis: any;
};

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();

  const [project, setProject] = useState<ProjectData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadProject() {
      try {
        const { data } = await supabase.auth.getSession();

        if (!data.session) {
          router.push("/login");
          return;
        }

        const response = await fetch(
          `/api/editor/${params.id}`,
          {
            headers: {
              Authorization:
                `Bearer ${data.session.access_token}`,
            },
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Gagal membuka editor.");
        }

        if (!cancelled) {
          setProject(result.project);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProject();

    return () => {
      cancelled = true;
    };
  }, [params.id, router]);

  if (loading) {
    return (
      <main className="motion-editor-loading">
        <LoaderCircle className="spin" size={30} />
        <p>Preparing your editing timeline...</p>
      </main>
    );
  }

  if (error || !project) {
    return (
      <main className="motion-editor-loading">
        <p>{error || "Project tidak ditemukan."}</p>
        <button onClick={() => router.back()}>
          Kembali
        </button>
      </main>
    );
  }

  const analysis = project.analysis;
  const duration = Math.max(
    1,
    Number(project.duration_seconds ||
      analysis.overview?.duration_seconds || 30)
  );

  const fps = 30;
  const width = 1080;
  const height =
    project.aspect_ratio === "16:9" ? 608 : 1920;

  const subtitles = analysis.subtitles || [];
  const graphics = analysis.motion_graphics || [];
  const broll = analysis.b_roll || [];

  return (
    <main className="motion-editor">
      <header className="motion-editor-header">
        <button
          className="editor-back"
          onClick={() => router.back()}
        >
          <ArrowLeft size={17} />
        </button>

        <div className="editor-brand">
          <Sparkles size={18} />
          <b>MotionCut AI</b>
          <span>STORYTELLING EDITOR</span>
        </div>

        <div className="editor-project-name">
          {project.title || "Untitled project"}
        </div>

        <div className="editor-header-status">
          <span className="editor-status-dot" />
          AI EDIT PLAN READY
        </div>
      </header>

      <div className="editor-workspace">
        <section className="editor-preview-area">
          <div className="editor-preview-top">
            <div>
              <b>LIVE PREVIEW</b>
              <span>AI Generated Composition</span>
            </div>
            <span>STORYTELLING / 30 FPS</span>
          </div>

          <div className="editor-player">
            <Player
              component={StorytellingVideo}
              inputProps={{
                src: project.video_url,
                duration,
                subtitles,
                graphics,
                broll,
              }}
              durationInFrames={Math.ceil(duration * fps)}
              compositionWidth={width}
              compositionHeight={height}
              fps={fps}
              controls
              clickToPlay
              doubleClickToFullscreen
              style={{
                width: "100%",
                maxHeight: "75vh",
                aspectRatio: `${width}/${height}`,
              }}
            />
          </div>

          <div className="editor-preview-note">
            <Sparkles size={13} />
            Preview menggunakan AI editing plan Gemini.
          </div>

          <section className="editor-timeline">
            <div className="timeline-heading">
              <b>EDITING TIMELINE</b>
              <span>{duration.toFixed(1)} seconds</span>
            </div>

            <div className="timeline-track">
              <div className="timeline-track-label">
                <Captions size={14} /> SUBTITLE
              </div>
              <div className="timeline-segments">
                {subtitles.map((item: any, i: number) => (
                  <div
                    key={i}
                    className="timeline-segment subtitle-segment"
                    style={{
                      left: `${item.start / duration * 100}%`,
                      width: `${Math.max(
                        0.5,
                        (item.end - item.start) / duration * 100
                      )}%`,
                    }}
                    title={item.text}
                  />
                ))}
              </div>
            </div>

            <div className="timeline-track">
              <div className="timeline-track-label">
                <Layers size={14} /> MOTION
              </div>
              <div className="timeline-segments">
                {graphics.filter(
                  (item: any) => item.type !== "zoom_in"
                ).map((item: any, i: number) => (
                  <div
                    key={i}
                    className="timeline-segment motion-segment"
                    style={{
                      left: `${item.start / duration * 100}%`,
                      width: `${Math.max(
                        0.5,
                        (item.end - item.start) / duration * 100
                      )}%`,
                    }}
                    title={item.text}
                  />
                ))}
              </div>
            </div>

            <div className="timeline-track">
              <div className="timeline-track-label">
                <ImageIcon size={14} /> B-ROLL
              </div>
              <div className="timeline-segments">
                {broll.map((item: any, i: number) => (
                  <div
                    key={i}
                    className="timeline-segment broll-segment"
                    style={{
                      left: `${item.start / duration * 100}%`,
                      width: `${Math.max(
                        0.5,
                        (item.end - item.start) / duration * 100
                      )}%`,
                    }}
                    title={item.search_query}
                  />
                ))}
              </div>
            </div>

            <div className="timeline-track">
              <div className="timeline-track-label">
                <Volume2 size={14} /> SFX
              </div>
              <div className="timeline-segments">
                {(analysis.sound_effects || []).map(
                  (item: any, i: number) => (
                    <div
                      key={i}
                      className="timeline-sfx"
                      style={{
                        left: `${item.timestamp / duration * 100}%`,
                      }}
                      title={item.type}
                    />
                  )
                )}
              </div>
            </div>
          </section>
        </section>

        <aside className="editor-inspector">
          <div className="inspector-title">
            <Sparkles size={17} />
            <b>AI EDITING PLAN</b>
          </div>

          <div className="inspector-section">
            <span>VIDEO OVERVIEW</span>
            <h3>{analysis.overview?.title}</h3>
            <p>{analysis.overview?.summary}</p>
          </div>

          <div className="inspector-section">
            <span>HOOK</span>
            <div className="inspector-highlight">
              {analysis.hook?.transcript || "No hook detected"}
            </div>
          </div>

          <div className="inspector-metrics">
            <div>
              <b>{subtitles.length}</b>
              <span>Subtitles</span>
            </div>
            <div>
              <b>{graphics.length}</b>
              <span>Motion</span>
            </div>
            <div>
              <b>{broll.length}</b>
              <span>B-roll</span>
            </div>
            <div>
              <b>{(analysis.sound_effects || []).length}</b>
              <span>SFX</span>
            </div>
          </div>

          <div className="inspector-section">
            <span>EDITING DIRECTION</span>
            <p>
              {analysis.final_editing_notes?.overall_direction}
            </p>
          </div>

          <div className="inspector-section">
            <span>RETENTION NOTES</span>
            {(analysis.retention || []).slice(0, 5).map(
              (item: any, i: number) => (
                <div className="retention-item" key={i}>
                  <b>{item.timestamp.toFixed(1)}s</b>
                  <p>{item.recommendation}</p>
                </div>
              )
            )}
          </div>

          <div className="editor-render-notice">
            <Film size={17} />
            <div>
              <b>Preview mode</b>
              <p>Final MP4 rendering tersedia di Stage 5.</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
