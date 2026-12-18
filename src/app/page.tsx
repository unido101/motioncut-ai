
"use client";

import { ChangeEvent, DragEvent, useCallback, useEffect, useRef, useState } from "react";
import * as tus from "tus-js-client";
import {
  ArrowRight, Check, ChevronDown, Clapperboard, CloudUpload,
  Film, FolderOpen, Layers3, LogOut, Mic2, Play, Settings2,
  Sparkles, Subtitles, WandSparkles, X, LoaderCircle, Download,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Session } from "@supabase/supabase-js";
import AnalyzeProjectButton from "@/components/analyze-project-button";
import Link from "next/link";

type Project = {
  id: string;
  title: string;
  original_file_name: string;
  original_file_path: string;
  file_size: number;
  duration_seconds: number | null;
  video_width: number | null;
  video_height: number | null;
  aspect_ratio: string;
  preset: string;
  status: "uploading" | "uploaded" | "processing" | "completed" | "failed";
  created_at: string;
  analysis_status?: string;
  analysis?: any;
  analyzed_at?: string | null;
  analysis_error?: string | null;
};

type VideoInfo = {
  file: File;
  url: string;
  durationSeconds: number;
  durationLabel: string;
  dimensions: string;
  width: number;
  height: number;
};

const stages = [
  { icon: Mic2, title: "Analisis audio & transkrip", detail: "Mengenali ucapan, jeda, dan kata penting." },
  { icon: Subtitles, title: "Dynamic subtitles", detail: "Subtitle sinkron dengan highlight keyword." },
  { icon: Layers3, title: "Motion & visual", detail: "Menentukan animasi, ilustrasi, dan B-roll." },
  { icon: Clapperboard, title: "Cloud rendering", detail: "Merender video final dalam format MP4." },
];

const MAX_FILE_SIZE = 1024 * 1024 * 1024;
const BUCKET = "videos";

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function base64(value: string) {
  return btoa(unescape(encodeURIComponent(value)));
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [video, setVideo] = useState<VideoInfo | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preset, setPreset] = useState("Kinetic Typography");
  const [aspect, setAspect] = useState("9:16");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [activeView, setActiveView] = useState<"create" | "projects">("create");

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) setError(error.message);
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (video?.url) URL.revokeObjectURL(video.url);
    };
  }, [video]);

  const loadProjects = useCallback(async () => {
    if (!session?.user.id) return;

    setProjectsLoading(true);

    const { data, error: queryError } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`Gagal memuat project: ${queryError.message}`);
    } else {
      setProjects((data ?? []) as Project[]);
    }

    setProjectsLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    if (session) void loadProjects();
  }, [session, loadProjects]);

  async function handleAuth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setError("");
    setNotice("");

    try {
      if (authMode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;

        if (!data.session) {
          setNotice("Akun berhasil dibuat. Periksa email untuk konfirmasi, lalu login.");
        } else {
          setNotice("Akun berhasil dibuat dan kamu sudah login.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setNotice("Berhasil login.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Autentikasi gagal.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProjects([]);
    setActiveView("create");
    setNotice("Kamu sudah logout.");
  }

  function loadFile(file?: File) {
    if (!file) return;

    const allowed = ["video/mp4", "video/quicktime", "video/webm"];

    if (!allowed.includes(file.type)) {
      setError("Format belum didukung. Gunakan MP4, MOV, atau WebM.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError("Ukuran maksimum file adalah 1 GB.");
      return;
    }

    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";

    probe.onloadedmetadata = () => {
      setVideo({
        file,
        url,
        durationSeconds: Number.isFinite(probe.duration) ? probe.duration : 0,
        durationLabel: Number.isFinite(probe.duration) ? formatDuration(probe.duration) : "Tidak diketahui",
        dimensions: `${probe.videoWidth} × ${probe.videoHeight}`,
        width: probe.videoWidth,
        height: probe.videoHeight,
      });

      setError("");
      setNotice("");
    };

    probe.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Video tidak dapat dibaca. Coba file video lain.");
    };

    probe.src = url;
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    loadFile(event.target.files?.[0]);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    loadFile(event.dataTransfer.files?.[0]);
  }

  function removeVideo() {
    if (video?.url) URL.revokeObjectURL(video.url);
    setVideo(null);

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function uploadVideo() {
    if (!video || !session?.user) return;

    setUploading(true);
    setUploadProgress(0);
    setError("");
    setNotice("Menyiapkan upload aman ke Supabase Storage...");

    const userId = session.user.id;

    const safeName = video.file.name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .slice(-120);

    const objectPath = `${userId}/${crypto.randomUUID()}-${safeName}`;
    const projectTitle = video.file.name.replace(/\.[^/.]+$/, "");

    try {
      const { data: authData, error: authError } = await supabase.auth.getSession();

      if (authError) throw authError;

      const accessToken = authData.session?.access_token;

      if (!accessToken) {
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }

      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

      await new Promise<void>((resolve, reject) => {
        const upload = new tus.Upload(video.file, {
          endpoint: `${supabaseUrl}/storage/v1/upload/resumable`,
          retryDelays: [0, 3000, 5000, 10000, 20000],
          headers: {
            authorization: `Bearer ${accessToken}`,
            apikey: supabaseKey,
            "x-upsert": "false",
          },
          metadata: {
            bucketName: BUCKET,
            objectName: objectPath,
            contentType: video.file.type || "application/octet-stream",
            cacheControl: "3600",
          },
          chunkSize: 6 * 1024 * 1024,
          onError: reject,
          onProgress: (bytesUploaded, bytesTotal) => {
            setUploadProgress(Math.round((bytesUploaded / bytesTotal) * 100));
          },
          onSuccess: () => resolve(),
        });

        upload.start();
      });

      const { data: project, error: insertError } = await supabase
        .from("projects")
        .insert({
          user_id: userId,
          title: projectTitle,
          original_file_name: video.file.name,
          original_file_path: objectPath,
          file_size: video.file.size,
          mime_type: video.file.type || "application/octet-stream",
          duration_seconds: video.durationSeconds,
          video_width: video.width,
          video_height: video.height,
          aspect_ratio: aspect,
          preset,
          status: "uploaded",
        })
        .select()
        .single();

      if (insertError) {
        await supabase.storage.from(BUCKET).remove([objectPath]);
        throw new Error(`Video terunggah, tetapi metadata gagal disimpan: ${insertError.message}`);
      }

      setNotice("Upload selesai. Video dan data project sudah tersimpan di cloud.");
      setProjects((current) => [project as Project, ...current]);
      setActiveView("projects");
      removeVideo();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload gagal. Coba lagi.");
    } finally {
      setUploading(false);
    }
  }

  async function openOriginal(project: Project) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(project.original_file_path, 60 * 10);

    if (error) {
      setError(`Tidak bisa membuat link video: ${error.message}`);
      return;
    }

    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function deleteProject(project: Project) {
    const confirmed = window.confirm(`Hapus project "${project.title}" dan file videonya?`);

    if (!confirmed) return;

    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove([project.original_file_path]);

    if (storageError) {
      setError(`Gagal menghapus file: ${storageError.message}`);
      return;
    }

    const { error: dbError } = await supabase
      .from("projects")
      .delete()
      .eq("id", project.id);

    if (dbError) {
      setError(`File terhapus, tetapi metadata gagal dihapus: ${dbError.message}`);
      return;
    }

    setProjects((current) => current.filter((item) => item.id !== project.id));
    setNotice("Project berhasil dihapus.");
  }

  if (authLoading) {
    return (
      <div className="auth-loading">
        <LoaderCircle className="spin" size={24} />
        Menghubungkan ke MotionCut...
      </div>
    );
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <div className="brand auth-brand">
            <div className="brand-mark">
              <Clapperboard size={19} />
            </div>
            <div>
              <strong>motioncut<span> AI</span></strong>
              <small>VIDEO WORKSPACE</small>
            </div>
          </div>

          <div className="eyebrow">
            <Sparkles size={14} /> YOUR AI VIDEO WORKSPACE
          </div>

          <h1>{authMode === "login" ? "Welcome back." : "Create your workspace."}</h1>

          <p className="auth-description">
            Login untuk menyimpan dan mengelola project video kamu di cloud.
          </p>

          <form onSubmit={handleAuth} className="auth-form">
            <label>
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                required
                minLength={6}
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 6 karakter"
              />
            </label>

            <button className="generate-button auth-submit" disabled={authBusy}>
              {authBusy ? <LoaderCircle className="spin" size={16} /> : null}
              {authMode === "login" ? "Login to workspace" : "Create account"}
              <ArrowRight size={16} />
            </button>
          </form>

          <div className="auth-switch">
            {authMode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}
            {" "}
            <button
              onClick={() => {
                setAuthMode(authMode === "login" ? "signup" : "login");
                setError("");
                setNotice("");
              }}
            >
              {authMode === "login" ? "Daftar sekarang" : "Login"}
            </button>
          </div>

          {notice && <div className="notice success-notice">{notice}</div>}
          {error && <div className="notice">{error}</div>}

          <small className="auth-foot">Private workspace · Secure cloud storage</small>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Clapperboard size={19} />
          </div>
          <div>
            <strong>motioncut<span> AI</span></strong>
            <small>VIDEO WORKSPACE</small>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="nav-list">
          <button
            className={`nav-item ${activeView === "create" ? "active" : ""}`}
            onClick={() => setActiveView("create")}
          >
            <WandSparkles size={17} /> Create video
          </button>

          <button
            className={`nav-item ${activeView === "projects" ? "active" : ""}`}
            onClick={() => setActiveView("projects")}
          >
            <FolderOpen size={17} /> My projects
            <span className="soon">{projects.length}</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <div className="plan-icon">
              <Sparkles size={16} />
            </div>
            <strong>AI Studio</strong>
            <p>Workspace editing otomatis untuk video pendek.</p>
            <span className="plan-status"><i /> CLOUD CONNECTED</span>
          </div>

          <button
            className="nav-item muted"
            onClick={() => setNotice("Pengaturan workspace akan tersedia pada tahap berikutnya.")}
          >
            <Settings2 size={17} /> Settings
          </button>

          <div className="profile">
            <div className="avatar">{session.user.email?.[0]?.toUpperCase() ?? "U"}</div>
            <div className="profile-email">
              <strong>{session.user.email}</strong>
              <small>Personal workspace</small>
            </div>
            <button className="logout-button" title="Logout" onClick={signOut}>
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span>
            <b>{activeView === "create" ? "Create video" : "My projects"}</b>
          </div>
          <div className="top-right">
            <span className="status-dot" /> Supabase connected
            <div className="top-avatar">{session.user.email?.[0]?.toUpperCase() ?? "U"}</div>
          </div>
        </header>

        <div className="content">
          {activeView === "create" ? (
            <>
              <div className="intro">
                <div className="eyebrow">
                  <Sparkles size={14} /> AI VIDEO EDITOR
                </div>
                <h1>
                  Turn raw footage into<br />
                  <em>scroll-stopping</em> content.
                </h1>
                <p>
                  Upload video talking head atau podcast. MotionCut akan membantu
                  mengubahnya menjadi konten pendek dengan subtitle, motion graphic, dan B-roll.
                </p>
              </div>

              <div className="editor-grid">
                <section className="panel upload-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="step">01</span>
                      <div>
                        <h2>Upload your video</h2>
                        <p>Video akan disimpan ke Supabase Storage.</p>
                      </div>
                    </div>

                    {video && (
                      <button className="text-button" onClick={removeVideo}>
                        <X size={14} /> Remove
                      </button>
                    )}
                  </div>

                  {!video ? (
                    <div
                      className={`dropzone ${dragging ? "dragging" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={handleDrop}
                      onClick={() => inputRef.current?.click()}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          inputRef.current?.click();
                        }
                      }}
                    >
                      <input
                        ref={inputRef}
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm"
                        hidden
                        onChange={handleFileInput}
                      />
                      <div className="upload-icon"><CloudUpload size={26} /></div>
                      <h3>Drop your video here</h3>
                      <p>atau <b>browse files</b> dari perangkatmu</p>
                      <div className="file-types">
                        <span>MP4</span><span>MOV</span><span>WEBM</span>
                        <i /> Maks. 1 GB
                      </div>
                    </div>
                  ) : (
                    <div className="selected-video">
                      <div className="video-preview">
                        <video src={video.url} controls playsInline />
                        <div className="preview-tag">
                          <Play size={12} /> LOCAL PREVIEW
                        </div>
                      </div>
                      <div className="file-meta">
                        <div className="file-icon"><Film size={19} /></div>
                        <div className="file-name">
                          <strong>{video.file.name}</strong>
                          <small>
                            {formatBytes(video.file.size)} · {video.durationLabel} · {video.dimensions}
                          </small>
                        </div>
                        <Check className="check-icon" size={19} />
                      </div>
                    </div>
                  )}

                  {uploading && (
                    <div className="upload-progress">
                      <div className="progress-copy">
                        <span>Uploading to cloud...</span>
                        <b>{uploadProgress}%</b>
                      </div>
                      <div className="progress-track">
                        <i style={{ width: `${uploadProgress}%` }} />
                      </div>
                    </div>
                  )}

                  {error && <div className="notice">{error}</div>}
                  {notice && <div className="notice success-notice">{notice}</div>}

                  <div className="privacy-note">
                    Private upload · File disimpan pada folder akun kamu.
                  </div>
                </section>

                <section className="panel settings-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="step">02</span>
                      <div>
                        <h2>Editing style</h2>
                        <p>Atur hasil akhir video.</p>
                      </div>
                    </div>
                  </div>

                  <label className="field-label">VISUAL PRESET</label>

                  <div className="preset-list">
                    {[
                      ["Kinetic Typography", "Subtitle dinamis + lime highlight", "Aa"],
                      ["Podcast Clean", "Minimal, fokus pada pembicara", "P"],
                      ["Documentary Motion", "Narasi + visual pendukung", "D"],
                      ["Storytelling", "Ritme cepat + cutaway visual", "S"],
                    ].map(([name, desc, letter]) => (
                      <button
                        key={name}
                        className={`preset ${preset === name ? "selected" : ""}`}
                        onClick={() => setPreset(name)}
                      >
                        <span className="preset-thumb">{letter}</span>
                        <span className="preset-copy">
                          <b>{name}</b>
                          <small>{desc}</small>
                        </span>
                        <span className="radio">{preset === name && <i />}</span>
                      </button>
                    ))}
                  </div>

                  <div className="field-row">
                    <div>
                      <label className="field-label">ASPECT RATIO</label>
                      <div className="segmented">
                        {["9:16", "1:1", "16:9"].map((v) => (
                          <button
                            key={v}
                            className={aspect === v ? "chosen" : ""}
                            onClick={() => setAspect(v)}
                          >
                            {v}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="field-label">OUTPUT</label>
                      <div className="output-pill">
                        1080p <ChevronDown size={13} />
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              <section className="workflow-panel">
                <div className="workflow-title">
                  <div>
                    <h2>What happens next?</h2>
                    <p>Empat tahap otomatis setelah video diproses.</p>
                  </div>
                  <span className="workflow-badge">AUTOMATION PIPELINE</span>
                </div>

                <div className="workflow-steps">
                  {stages.map((stage, i) => (
                    <div className="workflow-step" key={stage.title}>
                      <div className="workflow-icon"><stage.icon size={18} /></div>
                      <div>
                        <b>{stage.title}</b>
                        <small>{stage.detail}</small>
                      </div>
                      {i < stages.length - 1 && (
                        <ArrowRight className="workflow-arrow" size={15} />
                      )}
                    </div>
                  ))}
                </div>
              </section>

              <div className="bottom-action">
                <div>
                  <span className="ready-indicator" />
                  <b>{video ? "Video selected" : "Ready when you are"}</b>
                  <small>
                    {video
                      ? `${video.file.name} · ${preset} · ${aspect}`
                      : "Upload satu video untuk memulai project."}
                  </small>
                </div>

                <button
                  className="generate-button"
                  disabled={!video || uploading}
                  onClick={uploadVideo}
                >
                  {uploading ? (
                    <>
                      <LoaderCircle className="spin" size={16} />
                      Uploading {uploadProgress}%
                    </>
                  ) : (
                    <>
                      Upload to cloud <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="intro projects-intro">
                <div className="eyebrow">
                  <FolderOpen size={14} /> YOUR WORKSPACE
                </div>
                <h1>My <em>projects.</em></h1>
                <p>Semua video yang sudah kamu upload tersimpan di cloud.</p>
              </div>

              <section className="panel projects-panel">
                <div className="projects-heading">
                  <div>
                    <h2>Video library</h2>
                    <p>{projects.length} project tersimpan</p>
                  </div>
                  <button
                    className="generate-button"
                    onClick={() => setActiveView("create")}
                  >
                    New project <ArrowRight size={15} />
                  </button>
                </div>

                {projectsLoading ? (
                  <div className="empty-state">
                    <LoaderCircle className="spin" /> Memuat project...
                  </div>
                ) : projects.length === 0 ? (
                  <div className="empty-state">
                    <FolderOpen size={30} />
                    <b>Belum ada project</b>
                    <span>Upload video pertamamu untuk memulai.</span>
                    <button className="text-button" onClick={() => setActiveView("create")}>
                      Upload video <ArrowRight size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="project-list">
                    {projects.map((project) => (
                      <div className="project-row" key={project.id}>
                        <div className="project-file">
                          <Film size={19} />
                        </div>

                        <div className="project-info">
                          <AnalyzeProjectButton
                            projectId={project.id}
                            initialStatus={project.analysis_status}
                            initialAnalysis={project.analysis}
                          />

                          <b>{project.title}</b>

                          <small>
                            {project.original_file_name} · {formatBytes(project.file_size)} ·{" "}
                            {project.video_width ?? "?"}×{project.video_height ?? "?"}
                          </small>

                          <small>
                            {new Date(project.created_at).toLocaleString("id-ID")}
                          </small>

                          {/* TOMBOL OPEN AI EDITOR */}
                          {project.analysis_status === "completed" && (
                            <Link
                              href={`/editor/${project.id}`}
                              className="open-editor-button"
                            >
                              <Sparkles size={14} />
                              Open AI Editor
                              <ArrowRight size={14} />
                            </Link>
                          )}
                        </div>

                        <span className={`status-pill ${project.status}`}>
                          {project.status}
                        </span>

                        <button
                          className="icon-button"
                          title="Open original video"
                          onClick={() => openOriginal(project)}
                        >
                          <Download size={16} />
                        </button>

                        <button
                          className="icon-button danger"
                          title="Delete project"
                          onClick={() => deleteProject(project)}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {error && <div className="notice">{error}</div>}
                {notice && <div className="notice success-notice">{notice}</div>}
              </section>
            </>
          )}

          <footer>
            MotionCut AI <span>·</span> Built for creators <span>·</span> Cloud storage connected
          </footer>
        </div>
      </section>
    </main>
  );
}
