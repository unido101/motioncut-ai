
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const authorization = request.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "Login diperlukan." },
        { status: 401 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const supabase = createClient(url, key, {
      global: {
        headers: { Authorization: authorization },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: authData, error: authError } =
      await supabase.auth.getUser();

    if (authError || !authData.user) {
      return NextResponse.json(
        { success: false, error: "Sesi tidak valid." },
        { status: 401 }
      );
    }

    const { data: project, error } = await supabase
      .from("projects")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !project) {
      return NextResponse.json(
        { success: false, error: "Project tidak ditemukan." },
        { status: 404 }
      );
    }

    if (!project.original_file_path.startsWith(
      `${authData.user.id}/`
    )) {
      return NextResponse.json(
        { success: false, error: "Akses ditolak." },
        { status: 403 }
      );
    }

    if (project.analysis_status !== "completed" || !project.analysis) {
      return NextResponse.json(
        { success: false, error: "Analisis Gemini belum selesai." },
        { status: 409 }
      );
    }

    const { data: signed, error: signedError } =
      await supabase.storage
        .from("videos")
        .createSignedUrl(project.original_file_path, 3600);

    if (signedError || !signed?.signedUrl) {
      throw new Error("Gagal membuat URL video.");
    }

    return NextResponse.json({
      success: true,
      project: {
        id: project.id,
        title: project.title,
        duration_seconds: project.duration_seconds,
        aspect_ratio: project.aspect_ratio,
        mime_type: project.mime_type,
        analysis: project.analysis,
        video_url: signed.signedUrl,
      },
    });

  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error
          ? error.message
          : "Gagal membuka editor.",
      },
      { status: 500 }
    );
  }
}
