import React, { useEffect, useRef, useState } from "react";
import { AppState, Linking, StyleSheet } from "react-native";
import { Camera, CameraView } from "expo-camera";
import * as Manip from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { CameraFrame, type CaptureProps } from "./CameraFrame";

export default function PhotoCapture({
  onPhoto,
  onReady,
  gpsReady,
  label,
}: CaptureProps) {
  const view = useRef<CameraView>(null),
    alive = useRef(true),
    locked = useRef(false),
    blocked = useRef(false);
  const [allowed, A] = useState(false),
    [ready, R] = useState(false),
    [error, E] = useState(""),
    [working, W] = useState(false),
    [attempt, retry] = useState(0),
    [foreground, F] = useState(true);
  useEffect(() => {
    alive.current = true;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        F(false);
        R(false);
      } else if (state === "active") {
        F(true);
        if (blocked.current)
          Camera.getCameraPermissionsAsync()
            .then((p) => {
              if (alive.current && p.granted) {
                blocked.current = false;
                E("");
                A(true);
              }
            })
            .catch(() => {});
      }
    });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, []);
  useEffect(() => {
    let live = true;
    A(false);
    R(false);
    E("");
    (async () => {
      try {
        let p = await Camera.getCameraPermissionsAsync();
        if (!live) return;
        if (!p.granted && p.canAskAgain)
          p = await Camera.requestCameraPermissionsAsync();
        if (!live) return;
        blocked.current = !p.granted && !p.canAskAgain;
        A(p.granted);
        if (!p.granted)
          E(
            "Izinkan akses kamera di pengaturan perangkat untuk mencatat kehadiran.",
          );
      } catch {
        if (live) E("Kamera tidak dapat dibuka. Periksa izin dan coba lagi.");
      }
    })();
    return () => {
      live = false;
    };
  }, [attempt]);
  async function snap() {
    if (!view.current || !gpsReady || !ready || locked.current) return;
    locked.current = true;
    W(true);
    const temporary: string[] = [];
    try {
      const at = Date.now(),
        a = await view.current.takePictureAsync({ quality: 0.8 });
      temporary.push(a.uri);
      if (!alive.current) return;
      const img = await Manip.manipulateAsync(
        a.uri,
        [
          {
            resize:
              a.width >= a.height
                ? { width: Math.min(640, a.width) }
                : { height: Math.min(640, a.height) },
          },
        ],
        { base64: true, compress: 0.63, format: Manip.SaveFormat.JPEG },
      );
      temporary.push(img.uri);
      if (!img.base64 || img.base64.length > 300000) throw Error();
      if (alive.current) onPhoto("data:image/jpeg;base64," + img.base64, at);
    } catch {
      if (alive.current) {
        R(false);
        E("Foto belum berhasil diambil. Coba kamera lagi.");
      }
    } finally {
      for (const uri of new Set(temporary)) {
        if (uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/")) {
          try {
            const f = new File(uri);
            if (f.exists) f.delete();
          } catch {
            /* The temporary copy may have already been removed. */
          }
        }
      }
      locked.current = false;
      if (alive.current) W(false);
    }
  }
  return (
    <CameraFrame
      label={label}
      ready={ready}
      gpsReady={gpsReady}
      error={error}
      working={working}
      capture={snap}
      retry={() => {
        if (blocked.current)
          Linking.openSettings().catch(() =>
            E("Buka pengaturan perangkat dan izinkan kamera Nuvora."),
          );
        else retry((n) => n + 1);
      }}
    >
      {allowed && foreground && !error && (
        <CameraView
          key={attempt}
          ref={view}
          facing="front"
          mode="picture"
          style={StyleSheet.absoluteFill}
          onCameraReady={() => {
            R(true);
            onReady();
          }}
          onMountError={() => {
            R(false);
            E(
              "Kamera tidak tersedia. Tutup aplikasi kamera lain, lalu coba lagi.",
            );
          }}
        />
      )}
    </CameraFrame>
  );
}
