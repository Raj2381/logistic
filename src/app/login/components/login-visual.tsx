"use client";

export default function LoginVisual() {
  return (
    <div className="login-scene-layer login-video-layer" aria-hidden="true">
      <video
        className="login-background-video"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
      >
        <source
          src="/videos/rtc-logistics-background.mp4"
          type="video/mp4"
        />
      </video>
    </div>
  );
}
