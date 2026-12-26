import React, { useEffect, useRef, useState } from "react";
import { AppState, Linking, Platform, View } from "react-native";
import { Sheet, Button, Icon, T, Tap, useTheme, row, Note } from "./UI";

type Access = "granted" | "prompt" | "blocked" | "unknown" | "unavailable";
export type DeviceAccess = { camera: Access; location: Access };
type Key = keyof DeviceAccess;
export const setupKey = "nuvora.access-intro.v1";
export const accessReady = (a: DeviceAccess) =>
  a.camera === "granted" && a.location === "granted";
// A saved onboarding choice is not an OS permission. Always check live grants again.
export function needsAccessSetup(a: DeviceAccess, previous: string | null) {
  return (["camera", "location"] as const).some(
    (k) => a[k] !== "granted" && !(a[k] === "unknown" && previous === "ready"),
  );
}
const nativeState = (p: { granted: boolean; canAskAgain: boolean }): Access =>
  p.granted ? "granted" : p.canAskAgain ? "prompt" : "blocked";
async function inspect(key: Key): Promise<Access> {
  try {
    if (Platform.OS === "web") {
      if (
        !window.isSecureContext ||
        (key === "camera"
          ? !navigator.mediaDevices?.getUserMedia
          : !navigator.geolocation)
      )
        return "unavailable";
      if (!navigator.permissions?.query) return "unknown";
      const p = await navigator.permissions.query({
        name: (key === "camera" ? "camera" : "geolocation") as PermissionName,
      });
      return p.state === "denied" ? "blocked" : p.state;
    }
    return nativeState(
      key === "camera"
        ? await (await import("expo-camera")).Camera.getCameraPermissionsAsync()
        : await (await import("expo-location")).getForegroundPermissionsAsync(),
    );
  } catch {
    return "unknown";
  }
}
export async function inspectDeviceAccess(): Promise<DeviceAccess> {
  const [camera, location] = await Promise.all([
    inspect("camera"),
    inspect("location"),
  ]);
  return { camera, location };
}
async function ask(key: Key): Promise<Access> {
  if (Platform.OS !== "web")
    return nativeState(
      key === "camera"
        ? await (
            await import("expo-camera")
          ).Camera.requestCameraPermissionsAsync()
        : await (
            await import("expo-location")
          ).requestForegroundPermissionsAsync(),
    );
  if (key === "camera") {
    // Browsers request camera permission by opening a stream. Never capture a frame.
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "user" },
        width: { ideal: 160 },
        height: { ideal: 120 },
      },
      audio: false,
    });
    stream.getTracks().forEach((track) => track.stop());
  } else {
    // One permission check only; discard the result. Attendance obtains a fresh fix.
    await new Promise<void>((ok, no) =>
      navigator.geolocation.getCurrentPosition(() => ok(), no, {
        enableHighAccuracy: false,
        maximumAge: 300000,
        timeout: 10000,
      }),
    );
  }
  return "granted";
}
export default function PermissionSetup({
  initial,
  finish,
}: {
  initial: DeviceAccess;
  finish: (ready: boolean) => void;
}) {
  const t = useTheme(),
    [access, A] = useState(initial),
    [step, S] = useState<Key | null>(null),
    [hint, H] = useState("");
  const alive = useRef(true),
    busy = useRef(false),
    finished = useRef(false),
    returned = useRef(false);
  function exit(ready: boolean) {
    if (!alive.current || finished.current) return;
    finished.current = true;
    finish(ready);
  }
  useEffect(() => {
    alive.current = true;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active" && returned.current) {
        returned.current = false;
        void inspectDeviceAccess().then((next) => {
          if (!alive.current || finished.current) return;
          A(next);
          if (accessReady(next)) exit(true);
        });
      }
    });
    return () => {
      alive.current = false;
      sub.remove();
    };
  }, []);
  const blocked = access.camera === "blocked" || access.location === "blocked";
  async function allow() {
    if (busy.current || finished.current) return;
    busy.current = true;
    H("");
    try {
      let next = { ...access };
      for (const key of ["camera", "location"] as const) {
        if (!alive.current || finished.current) return;
        const actual = await inspect(key);
        if (!alive.current || finished.current) return;
        // Some browsers support getUserMedia but not camera permission queries.
        next[key] =
          actual === "unknown" && next[key] === "granted" ? "granted" : actual;
        if (
          next[key] === "granted" ||
          next[key] === "blocked" ||
          next[key] === "unavailable"
        )
          continue;
        S(key);
        try {
          next[key] = await ask(key);
        } catch (e) {
          const reason = e as { name?: string; code?: number };
          const checked = await inspect(key);
          next[key] =
            checked === "granted"
              ? "granted"
              : reason.name === "NotAllowedError" || reason.code === 1
                ? "blocked"
                : reason.name === "NotFoundError"
                  ? "unavailable"
                  : checked;
        }
        if (!alive.current || finished.current) return;
        A({ ...next });
      }
      if (!alive.current || finished.current) return;
      A(next);
      if (accessReady(next)) {
        exit(true);
        return;
      }
      H(
        next.camera === "blocked" || next.location === "blocked"
          ? Platform.OS === "web"
            ? "Buka izin situs di browser, aktifkan akses yang diperlukan, lalu periksa kembali."
            : "Aktifkan izin yang diperlukan di pengaturan Nuvora pada perangkat."
          : next.camera === "unavailable" || next.location === "unavailable"
            ? "Periksa kamera dan layanan lokasi perangkat. Di browser, gunakan HTTPS dan buka Nuvora di tab tersendiri."
            : "Akses belum siap. Periksa perangkat, lalu coba lagi.",
      );
    } finally {
      busy.current = false;
      if (alive.current && !finished.current) S(null);
    }
  }
  const descriptions = {
    camera: ["Kamera", "Untuk foto saat absen."],
    location: ["Lokasi", "Untuk mencatat titik kehadiran."],
  };
  const stateText: Record<Access, string> = {
    granted: "Siap",
    prompt: "Perlu izin",
    unknown: "Perlu izin",
    blocked: "Belum diizinkan",
    unavailable: "Tidak tersedia",
  };
  return (
    <Sheet
      centered
      title={
        accessReady(access) ? "Akses absensi siap" : "Siapkan akses absensi"
      }
      eyebrow="SELAMAT DATANG DI NUVORA"
      close={() => exit(false)}
    >
      <T color={t.sub} size={14} style={{ lineHeight: 21 }}>
        {accessReady(access)
          ? "Kamera dan lokasi sudah diizinkan."
          : "Atur kamera dan lokasi sekarang agar kamu bisa langsung absen nanti."}
      </T>
      <View style={{ gap: 10 }}>
        {(["camera", "location"] as const).map((key) => (
          <View
            key={key}
            style={{
              ...row,
              gap: 11,
              padding: 12,
              borderWidth: 1,
              borderColor: t.line,
              borderRadius: 10,
              backgroundColor: t.soft,
            }}
          >
            <View
              style={{ padding: 9, borderRadius: 9, backgroundColor: t.tint }}
            >
              <Icon
                name={key === "camera" ? "camera" : "map-pin"}
                color={t.blue}
                size={19}
              />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T bold size={14}>
                {descriptions[key][0]}
              </T>
              <T size={11} color={t.sub}>
                {descriptions[key][1]}
              </T>
            </View>
            <T
              bold
              size={10}
              color={access[key] === "granted" ? t.blue : t.sub}
            >
              {step === key ? "Meminta izin…" : stateText[access[key]]}
            </T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Icon name="shield" size={15} color={t.sub} />
        <T size={12} color={t.sub} style={{ flex: 1, lineHeight: 18 }}>
          Saat persiapan, akses hanya diuji. Tidak ada foto atau lokasi yang
          disimpan.
        </T>
      </View>
      {(hint || blocked) && (
        <Note icon="info">
          {hint ||
            (Platform.OS === "web"
              ? "Izin bisa diubah melalui pengaturan situs di browser."
              : "Izin bisa diubah melalui pengaturan perangkat.")}
        </Note>
      )}
      {blocked && Platform.OS !== "web" && (
        <Button
          secondary
          title="Buka pengaturan perangkat"
          icon="settings"
          disabled={!!step}
          onPress={() => {
            returned.current = true;
            Linking.openSettings().catch(() => {
              returned.current = false;
              H("Buka pengaturan perangkat, pilih Nuvora, lalu aktifkan izin.");
            });
          }}
        />
      )}
      <Button
        title={
          accessReady(access)
            ? "Selesai"
            : step
              ? `Menunggu izin ${step === "camera" ? "kamera" : "lokasi"}…`
              : blocked
                ? "Periksa kembali"
                : "Siapkan izin"
        }
        icon={accessReady(access) ? "check" : "shield"}
        busy={!!step}
        onPress={accessReady(access) ? () => exit(true) : allow}
      />
      {!accessReady(access) && (
        <Tap
          label="Atur izin nanti"
          onPress={() => exit(false)}
          style={{
            alignSelf: "center",
            paddingHorizontal: 16,
            paddingVertical: 5,
          }}
        >
          <T size={13} bold color={t.sub}>
            Nanti saja
          </T>
        </Tap>
      )}
    </Sheet>
  );
}
