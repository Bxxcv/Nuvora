import React, { useEffect, useRef, useState } from "react";
import { CameraFrame, type CaptureProps } from "./CameraFrame";

export default function PhotoCapture({
  onPhoto,
  onReady,
  gpsReady,
  label,
}: CaptureProps) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    locked = useRef(false);
  const [attempt, retry] = useState(0),
    [ready, R] = useState(false),
    [err, E] = useState(""),
    [working, W] = useState(false);
  useEffect(() => {
    let live = true;
    R(false);
    E("");
    locked.current = false;
    const stop = () => {
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
      if (video.current) video.current.srcObject = null;
    };
    const pause = () => {
      if (document.hidden && stream.current) {
        stop();
        R(false);
        E("Kamera dijeda. Aktifkan kembali untuk absen.");
      }
    };
    document.addEventListener("visibilitychange", pause);
    async function start() {
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error("unavailable");
        const s = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "user" },
            width: { ideal: 640 },
            height: { ideal: 480 },
          },
          audio: false,
        });
        if (!live || !video.current) {
          s.getTracks().forEach((track) => track.stop());
          return;
        }
        stream.current = s;
        video.current.srcObject = s;
        const track = s.getVideoTracks()[0];
        if (track)
          track.onended = () => {
            if (live) {
              stop();
              R(false);
              E("Koneksi kamera terputus. Hubungkan kembali kameramu.");
            }
          };
        await video.current.play();
        if (live && stream.current === s) {
          R(true);
          onReady();
        }
      } catch (e) {
        if (!live) return;
        stop();
        R(false);
        const name = (e as Error).name;
        E(
          name === "NotAllowedError"
            ? "Izinkan kamera di pengaturan situs. Jika dibuka dalam pratinjau, coba buka aplikasi di tab sendiri."
            : name === "NotReadableError"
              ? "Kamera sedang digunakan. Tutup aplikasi kamera lain, lalu coba lagi."
              : "Kamera tidak tersedia. Periksa kamera perangkat dan buka Nuvora melalui HTTPS.",
        );
      }
    }
    start();
    return () => {
      live = false;
      stop();
      document.removeEventListener("visibilitychange", pause);
    };
  }, [attempt, onReady]);
  function snap() {
    const v = video.current;
    if (!ready || !gpsReady || locked.current || !v) return;
    locked.current = true;
    W(true);
    try {
      if (v.readyState < 2 || !v.videoWidth || !v.videoHeight) throw Error();
      const at = Date.now(),
        scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)),
        c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(v.videoWidth * scale));
      c.height = Math.max(1, Math.round(v.videoHeight * scale));
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      let quality = 0.75,
        uri = c.toDataURL("image/jpeg", quality);
      while (uri.length > 260000 && quality > 0.22) {
        quality -= 0.1;
        uri = c.toDataURL("image/jpeg", quality);
      }
      if (!uri.startsWith("data:image/jpeg;base64,") || uri.length > 300000)
        throw Error();
      onPhoto(uri, at);
    } catch {
      locked.current = false;
      W(false);
      E("Foto belum berhasil diambil. Coba kamera lagi.");
    }
  }
  return (
    <CameraFrame
      label={label}
      ready={ready}
      gpsReady={gpsReady}
      error={err}
      working={working}
      capture={snap}
      retry={() => retry((n) => n + 1)}
    >
      <video
        ref={video}
        aria-label="Pratinjau kamera absensi"
        muted
        playsInline
        autoPlay
        disablePictureInPicture
        controls={false}
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: "scaleX(-1)",
          opacity: ready ? 1 : 0,
        }}
      />
    </CameraFrame>
  );
}
