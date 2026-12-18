
import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI, createPartFromUri, createUserContent } from "@google/genai";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const maxDuration = 300;

const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const BUCKET = "videos";

// Batas awal untuk menghindari penggunaan RAM serverless berlebihan.
// Dapat ditingkatkan setelah pipeline upload dianalisis.
const MAX_ANALYSIS_SIZE = 200 * 1024 * 1024;

const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

function jsonError(message: string, status = 400) {
  return NextResponse.json({ success: false, error: message }, { status });
}

function parseGeminiJSON(text: string) {
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  return JSON.parse(cleaned);
}

const EDITOR_PROMPT = `
Kamu adalah AI VIDEO EDITOR profesional yang ahli mengedit
video talking head, podcast, edukasi, dan storytelling.

Tugasmu menganalisis video secara menyeluruh dan menghasilkan
EDITING PLAN yang dapat digunakan oleh software video editor otomatis.

Gunakan bahasa Indonesia.

ATURAN PENTING:
1. Jangan mengarang ucapan atau isi video.
2. Gunakan timestamp dalam detik, bukan timecode string.
3. Timestamp harus berada dalam durasi video.
4. Jangan membuat subtitle dari kalimat yang tidak terdengar.
5. Pertahankan konteks dan maksud pembicara.
6. Jangan memotong kalimat sehingga maknanya berubah.
7. B-roll harus relevan dengan narasi.
8. Jangan menyarankan visual yang tidak berhubungan.
9. SFX tidak boleh menutupi suara pembicara.
10. Jika informasi tidak diketahui, gunakan null atau array kosong.

ANALISIS YANG HARUS DILAKUKAN:

A. VIDEO OVERVIEW
- Jenis konten.
- Topik utama.
- Ringkasan.
- Durasi.
- Karakter pembicara.
- Kualitas audio dan visual secara umum.

B. TRANSKRIP
- Ubah ucapan menjadi teks bahasa Indonesia.
- Pecah menjadi segmen pendek.
- Setiap segmen memiliki start dan end timestamp.
- Jangan mengklaim akurasi word-level jika tidak dapat dipastikan.

C. HOOK ANALYSIS
- Identifikasi hook pembuka.
- Tentukan apakah hook menarik.
- Rekomendasikan alternatif pembuka jika diperlukan.
- Jangan mengubah fakta.

D. EDITING TIMELINE
- Identifikasi jeda yang tidak perlu.
- Rekomendasikan bagian yang dapat dipotong.
- Berikan alasan setiap cut.
- Pertahankan jeda yang memiliki nilai emosional.

E. DYNAMIC SUBTITLE
- Buat subtitle singkat dan mudah dibaca.
- Maksimal 2 baris.
- Tandai kata penting untuk lime highlight.
- Hindari terlalu banyak kata dalam satu layar.

F. MOTION GRAPHICS
- Tentukan kapan teks besar muncul.
- Tentukan kapan keyword animation muncul.
- Tentukan kapan zoom in atau zoom out diperlukan.
- Berikan jenis animasi dan durasinya.

G. SOUND EFFECT
- Tentukan timestamp.
- Berikan jenis SFX.
- Berikan alasan penggunaannya.
- Jangan membuat SFX berlebihan.

H. B-ROLL
- Tentukan bagian yang membutuhkan B-roll.
- Berikan pencarian keyword stock footage.
- Jelaskan visual yang diinginkan.
- Berikan timestamp.
- Jika tidak diperlukan, jangan dipaksakan.

I. RETENTION
- Identifikasi bagian yang berpotensi membuat penonton bosan.
- Berikan rekomendasi peningkatan pacing.
- Tentukan momen penting yang harus dipertahankan.

OUTPUT WAJIB BERUPA JSON VALID.
Jangan gunakan Markdown atau code fence.

Gunakan struktur berikut:

{
  "overview": {
    "title": "",
    "topic": "",
    "summary": "",
    "content_type": "",
    "duration_seconds": 0,
    "language": "id",
    "editing_direction": ""
  },
  "hook": {
    "start": 0,
    "end": 0,
    "transcript": "",
    "strength": "strong",
    "recommendation": ""
  },
  "transcript": [
    {
      "start": 0,
      "end": 0,
      "text": "",
      "highlight_words": []
    }
  ],
  "cuts": [
    {
      "start": 0,
      "end": 0,
      "reason": "",
      "priority": "medium"
    }
  ],
  "subtitles": [
    {
      "start": 0,
      "end": 0,
      "text": "",
      "highlight_words": [],
      "animation": "word_pop"
    }
  ],
  "motion_graphics": [
    {
      "start": 0,
      "end": 0,
      "type": "kinetic_text",
      "text": "",
      "animation": "pop_in",
      "position": "center",
      "purpose": ""
    }
  ],
  "sound_effects": [
    {
      "timestamp": 0,
      "type": "whoosh",
      "intensity": "low",
      "purpose": ""
    }
  ],
  "b_roll": [
    {
      "start": 0,
      "end": 0,
      "search_query": "",
      "visual_description": "",
      "purpose": ""
    }
  ],
  "retention": [
    {
      "timestamp": 0,
      "issue": "",
      "recommendation": ""
    }
  ],
  "final_editing_notes": {
    "pacing": "",
    "subtitle_style": "",
    "motion_style": "",
    "sound_design": "",
    "overall_direction": ""
  }
}
`;

export async function POST(request: NextRequest) {
  let supabase: ReturnType<typeof createClient> | null = null;
  let projectId = "";
  let uploadedFileName: string | undefined;

  try {
    // 1. Validate configuration
    const apiKey = process.env.GEMINI_API_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!apiKey || !supabaseUrl || !supabaseKey) {
      return jsonError("Server environment variables belum lengkap.", 500);
    }

    // 2. Authenticate user
    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return jsonError("Login diperlukan.", 401);
    }

    supabase = createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: authorization,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: userData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !userData.user) {
      return jsonError("Sesi tidak valid. Silakan login kembali.", 401);
    }

    // 3. Read project ID
    const body = await request.json();
    projectId = body.projectId;

    if (!projectId || typeof projectId !== "string") {
      return jsonError("Project ID tidak valid.");
    }

    // 4. Load project using RLS
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();

    if (projectError || !project) {
      return jsonError("Project tidak ditemukan atau tidak memiliki akses.", 404);
    }

    if (project.analysis_status === "processing") {
      return jsonError("Project sedang dianalisis.", 409);
    }

    if (!project.original_file_path.startsWith(`${userData.user.id}/`)) {
      return jsonError("Akses file ditolak.", 403);
    }

    if (project.file_size > MAX_ANALYSIS_SIZE) {
      return jsonError(
        "Ukuran video untuk analisis tahap ini maksimal 200 MB. Video asli tetap tersimpan."
      );
    }

    // 5. Update status
    await supabase
      .from("projects")
      .update({
        analysis_status: "processing",
        analysis_error: null,
      })
      .eq("id", projectId);

    // 6. Create temporary private URL
    const { data: signed, error: signedError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(project.original_file_path, 30 * 60);

    if (signedError || !signed?.signedUrl) {
      throw new Error("Tidak bisa mengakses video dari Supabase Storage.");
    }

    // 7. Download source video on server
    const videoResponse = await fetch(signed.signedUrl);

    if (!videoResponse.ok) {
      throw new Error("Gagal mengambil video dari Supabase.");
    }

    const videoBuffer = await videoResponse.arrayBuffer();

    if (videoBuffer.byteLength > MAX_ANALYSIS_SIZE) {
      throw new Error("Ukuran file melebihi batas analisis 200 MB.");
    }

    const mimeType = project.mime_type || "video/mp4";

    // 8. Upload to Gemini Files API
    const ai = new GoogleGenAI({ apiKey });

    const videoBlob = new Blob([videoBuffer], {
      type: mimeType,
    });

    const geminiFile = await ai.files.upload({
      file: videoBlob,
      config: {
        mimeType,
        displayName: project.original_file_name,
      },
    });

    uploadedFileName = geminiFile.name;

    if (!geminiFile.uri || !geminiFile.name) {
      throw new Error("Gemini gagal menerima file video.");
    }

    // 9. Wait until Gemini has processed the video
    let currentFile = geminiFile;
    let attempts = 0;

    while (currentFile.state?.toString() !== "ACTIVE") {
      if (currentFile.state?.toString() === "FAILED") {
        throw new Error("Gemini gagal memproses video.");
      }

      if (attempts >= 48) {
        throw new Error("Waktu pemrosesan video Gemini terlalu lama.");
      }

      await sleep(5000);

      currentFile = await ai.files.get({
        name: geminiFile.name,
      });

      attempts++;
    }

    // 10. Analyze video
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: createUserContent([
        createPartFromUri(
          currentFile.uri!,
          currentFile.mimeType || mimeType
        ),
        EDITOR_PROMPT,
      ]),
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });

    const responseText = response.text;

    if (!responseText) {
      throw new Error("Gemini tidak menghasilkan hasil analisis.");
    }

    const analysis = parseGeminiJSON(responseText);

    // 11. Validate minimum structure
    if (
      !analysis.overview ||
      !Array.isArray(analysis.transcript) ||
      !Array.isArray(analysis.subtitles)
    ) {
      throw new Error("Struktur hasil analisis Gemini tidak valid.");
    }

    // 12. Save result to Supabase
    const { error: saveError } = await supabase
      .from("projects")
      .update({
        analysis,
        analysis_status: "completed",
        analyzed_at: new Date().toISOString(),
        analysis_error: null,
        status: "uploaded",
      })
      .eq("id", projectId);

    if (saveError) {
      throw new Error(`Gagal menyimpan analisis: ${saveError.message}`);
    }

    return NextResponse.json({
      success: true,
      message: "Video berhasil dianalisis Gemini.",
      projectId,
      analysis,
    });

  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Analisis video gagal.";

    if (supabase && projectId) {
      await supabase
        .from("projects")
        .update({
          analysis_status: "failed",
          analysis_error: message.slice(0, 1000),
        })
        .eq("id", projectId);
    }

    return jsonError(message, 500);

  } finally {
    // Gemini Files API files are temporary.
    // Remove our temporary upload after analysis.
    if (uploadedFileName && process.env.GEMINI_API_KEY) {
      try {
        const ai = new GoogleGenAI({
          apiKey: process.env.GEMINI_API_KEY,
        });

        await ai.files.delete({
          name: uploadedFileName,
        });
      } catch {
        // Gemini automatically expires uploaded files.
      }
    }
  }
}
