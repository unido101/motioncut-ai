
"use client";

import React from "react";
import {
  AbsoluteFill,
  Video,
  useCurrentFrame,
  interpolate,
  spring,
} from "remotion";

type Subtitle = {
  start: number;
  end: number;
  text: string;
  highlight_words?: string[];
  animation?: string;
};

type MotionGraphic = {
  start: number;
  end: number;
  type: string;
  text: string;
  animation?: string;
  position?: string;
  purpose?: string;
};

type Broll = {
  start: number;
  end: number;
  search_query: string;
  visual_description: string;
  purpose?: string;
};

type Props = {
  src: string;
  duration: number;
  subtitles: Subtitle[];
  graphics: MotionGraphic[];
  broll: Broll[];
};

const FPS = 30;
const Lime = "#C7FF43";

// ======================================================
// HELPERS
// ======================================================

function isZoomGraphic(item: MotionGraphic) {
  const type = (item.type || "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return (
    type.includes("zoom") ||
    type.includes("push_in") ||
    type.includes("punch_in")
  );
}

// ======================================================
// SUBTITLE
// ======================================================

function SubtitleLayer({
  subtitles,
}: {
  subtitles: Subtitle[];
}) {
  const frame = useCurrentFrame();
  const currentTime = frame / FPS;

  const active = subtitles.find(
    (item) =>
      currentTime >= item.start &&
      currentTime < item.end
  );

  if (!active) return null;

  const localFrame = Math.max(
    0,
    frame - Math.round(active.start * FPS)
  );

  const enter = spring({
    frame: localFrame,
    fps: FPS,
    config: {
      damping: 15,
      stiffness: 180,
    },
  });

  const translateY = interpolate(
    enter,
    [0, 1],
    [35, 0]
  );

  const scale = interpolate(
    enter,
    [0, 1],
    [0.85, 1]
  );

  const highlighted = active.highlight_words || [];
  const words = active.text.split(" ");

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: "13%",
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          maxWidth: "88%",
          padding: "12px 20px",
          background: "rgba(12,16,13,0.76)",
          borderRadius: 12,
          textAlign: "center",
          transform: `translateY(${translateY}px) scale(${scale})`,
          opacity: enter,
          boxShadow: "0 8px 30px rgba(0,0,0,0.25)",
        }}
      >
        <div
          style={{
            fontFamily: "Arial, sans-serif",
            fontSize: 42,
            fontWeight: 900,
            lineHeight: 1.2,
            color: "white",
            textTransform: "uppercase",
            textShadow: "0 3px 8px rgba(0,0,0,.4)",
          }}
        >
          {words.map((word, index) => {
            const cleanWord = word.replace(
              /[.,!?;:]/g,
              ""
            );

            const isHighlight = highlighted.some(
              (item) =>
                item.toLowerCase() ===
                cleanWord.toLowerCase()
            );

            return (
              <React.Fragment key={index}>
                <span
                  style={{
                    color: isHighlight ? Lime : "white",
                  }}
                >
                  {word}
                </span>{" "}
              </React.Fragment>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ======================================================
// MOTION TEXT
// ======================================================

function MotionLayer({
  graphics,
}: {
  graphics: MotionGraphic[];
}) {
  const frame = useCurrentFrame();
  const currentTime = frame / FPS;

  const active = graphics.find(
    (item) =>
      !isZoomGraphic(item) &&
      currentTime >= item.start &&
      currentTime < item.end
  );

  if (!active) return null;

  const localFrame = Math.max(
    0,
    frame - Math.round(active.start * FPS)
  );

  const enter = spring({
    frame: localFrame,
    fps: FPS,
    config: {
      damping: 12,
      stiffness: 130,
    },
  });

  const y = interpolate(
    enter,
    [0, 1],
    [90, 0]
  );

  return (
    <AbsoluteFill
      style={{
        justifyContent:
          active.position === "bottom"
            ? "flex-end"
            : active.position === "top"
              ? "flex-start"
              : "center",
        alignItems: "center",
        padding: 50,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          background: Lime,
          color: "#111810",
          fontSize: 64,
          fontWeight: 1000,
          padding: "15px 25px",
          borderRadius: 12,
          textAlign: "center",
          transform: `translateY(${y}px) scale(${enter}) rotate(${
            (1 - enter) * -3
          }deg)`,
          opacity: enter,
          boxShadow: "0 12px 35px rgba(0,0,0,.25)",
          textTransform: "uppercase",
        }}
      >
        {active.text}
      </div>
    </AbsoluteFill>
  );
}

// ======================================================
// B-ROLL PLACEHOLDER
// ======================================================

function BrollLayer({
  items,
}: {
  items: Broll[];
}) {
  const frame = useCurrentFrame();
  const currentTime = frame / FPS;

  const active = items.find(
    (item) =>
      currentTime >= item.start &&
      currentTime < item.end
  );

  if (!active) return null;

  const localFrame = Math.max(
    0,
    frame - Math.round(active.start * FPS)
  );

  const opacity = interpolate(
    localFrame,
    [0, 12],
    [0, 1],
    { extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        background: "#101810",
        justifyContent: "center",
        alignItems: "center",
        opacity,
        padding: 40,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 20,
          border: "2px solid rgba(199,255,67,.5)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "radial-gradient(circle, #334632, #101810)",
          color: "white",
          textAlign: "center",
          padding: 30,
        }}
      >
        <div style={{ fontSize: 65 }}>◈</div>

        <div
          style={{
            color: Lime,
            fontSize: 30,
            fontWeight: 900,
            marginTop: 15,
          }}
        >
          B-ROLL PLACEHOLDER
        </div>

        <div
          style={{
            fontSize: 22,
            marginTop: 15,
            maxWidth: 700,
          }}
        >
          {active.search_query}
        </div>

        <div
          style={{
            fontSize: 15,
            color: "#b7c5ae",
            marginTop: 12,
          }}
        >
          {active.visual_description}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ======================================================
// ZOOM ENGINE
// ======================================================

function ZoomVideo({
  src,
  graphics,
}: {
  src: string;
  graphics: MotionGraphic[];
}) {
  const frame = useCurrentFrame();
  const currentTime = frame / FPS;

  const activeZoom = graphics.find(
    (item) =>
      isZoomGraphic(item) &&
      currentTime >= item.start &&
      currentTime < item.end
  );

  let scale = 1;

  if (activeZoom) {
    const startFrame = Math.round(
      activeZoom.start * FPS
    );

    const endFrame = Math.round(
      activeZoom.end * FPS
    );

    const segmentDuration = Math.max(
      1,
      endFrame - startFrame
    );

    const progress = interpolate(
      frame,
      [startFrame, endFrame],
      [0, 1],
      {
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      }
    );

    // Smooth zoom-in and zoom-out.
    // Peak zoom is 1.12 (12%).
    scale = 1 + 0.12 * Math.sin(progress * Math.PI);
  }

  return (
    <AbsoluteFill
      style={{
        overflow: "hidden",
        backgroundColor: "#080808",
      }}
    >
      <AbsoluteFill
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "center center",
        }}
      >
        <Video
          src={src}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
          }}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

// ======================================================
// MAIN COMPOSITION
// ======================================================

export const StorytellingVideo: React.FC<Props> = ({
  src,
  duration,
  subtitles,
  graphics,
  broll,
}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#080808",
        overflow: "hidden",
      }}
    >
      <ZoomVideo
        src={src}
        graphics={graphics}
      />

      <BrollLayer items={broll} />

      <MotionLayer graphics={graphics} />

      <SubtitleLayer subtitles={subtitles} />
    </AbsoluteFill>
  );
};
