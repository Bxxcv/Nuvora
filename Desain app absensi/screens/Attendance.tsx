import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { Image } from "expo-image";
import * as Location from "expo-location";
import PhotoCapture from "../components/PhotoCapture";
import { Button, Icon, T, Note, useTheme, row, Sheet } from "../components/UI";
import { Entry, Point, TTL, keyDay } from "../lib/model";
import { save } from "../lib/store";

type Fix = { point: Point; time: number };
type Shot = { uri: string; at: number };
async function readFix(): Promise<Fix> {
  if (Platform.OS === "web") {
    if (!navigator.geolocation)
      throw Error("GPS tidak tersedia di browser ini.");
    const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 15000,
      }),
    );
    return {
      point: {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
        demo: false,
      },
      time: pos.timestamp,
    };
  }
  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted && permission.canAskAgain)
    permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted)
    throw Error("Izinkan lokasi saat aplikasi digunakan, lalu coba lagi.");
  if (!(await Location.hasServicesEnabledAsync())) {
    if (Platform.OS === "android") await Location.enableNetworkProviderAsync();
    else
      throw Error(
        "Aktifkan Layanan Lokasi di pengaturan perangkat, lalu coba lagi.",
      );
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const p = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: true,
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              Error("Sinyal GPS belum ditemukan. Coba di tempat terbuka."),
            ),
          18000,
        );
      }),
    ]);
    return {
      point: {
        latitude: p.coords.latitude,
        longitude: p.coords.longitude,
        accuracy: p.coords.accuracy,
        demo: false,
      },
      time: p.timestamp,
    };
  } finally {
    clearTimeout(timer);
  }
}
function gpsMessage(e: unknown) {
  const v = e as { code?: number; message?: string };
  if (Platform.OS === "web") {
    return v.code === 1
      ? "Izinkan lokasi di pengaturan situs, lalu coba lagi."
      : v.code === 3
        ? "Sinyal GPS belum ditemukan. Coba di tempat terbuka."
        : "Lokasi tidak tersedia. Aktifkan GPS perangkat, lalu coba lagi.";
  }
  return v.message?.startsWith("Izinkan") ||
    v.message?.startsWith("Aktifkan") ||
    v.message?.startsWith("Sinyal")
    ? v.message
    : "Lokasi tidak tersedia. Periksa izin dan GPS perangkat.";
}

export default function Attendance({
  kind,
  online,
  close,
  onSaved,
}: {
  kind: "in" | "out";
  online: boolean;
  close: () => void;
  onSaved: (e: Entry) => void;
}) {
  const t = useTheme(),
    [fix, F] = useState<Fix | null>(null),
    [finding, G] = useState(false),
    [locErr, LE] = useState(""),
    [shot, P] = useState<Shot | null>(null),
    [error, E] = useState(""),
    [saving, S] = useState(false);
  const alive = useRef(true),
    lock = useRef(false),
    gpsStarted = useRef(false),
    request = useRef(0),
    label = kind === "in" ? "masuk" : "pulang";
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      request.current++;
    };
  }, []);
  const locate = useCallback(async () => {
    const id = ++request.current;
    G(true);
    LE("");
    F(null);
    try {
      const value = await readFix();
      if (!alive.current || id !== request.current) return null;
      F(value);
      return value;
    } catch (e) {
      if (alive.current && id === request.current) LE(gpsMessage(e));
      return null;
    } finally {
      if (alive.current && id === request.current) G(false);
    }
  }, []);
  // Sequence the first permission prompts so native dialogs never compete.
  const cameraReady = useCallback(() => {
    if (!gpsStarted.current) {
      gpsStarted.current = true;
      void locate();
    }
  }, [locate]);
  async function commit(snapshot: Shot) {
    if (!alive.current || lock.current || !fix) return;
    lock.current = true;
    S(true);
    E("");
    P(snapshot);
    try {
      const current = Date.now() - fix.time > 60000 ? await locate() : fix;
      if (!current || !alive.current) return;
      const { at, uri } = snapshot,
        day = keyDay(at);
      const entry: Entry = {
        id: day + ":" + kind,
        day,
        kind,
        at,
        point: current.point,
        offline: !online,
        expires: at + TTL,
      };
      await save(entry, uri);
      if (alive.current) onSaved(entry);
    } catch (e) {
      if (alive.current)
        E(
          (e as Error).name === "ConstraintError" || /UNIQUE/i.test(String(e))
            ? "Absensi ini sudah tercatat. Periksa riwayat kehadiranmu."
            : "Belum tersimpan. Periksa ruang penyimpanan, lalu coba lagi.",
        );
    } finally {
      lock.current = false;
      if (alive.current) S(false);
    }
  }
  return (
    <Sheet
      centered
      title={"Absen " + label}
      eyebrow="ABSENSI LANGSUNG"
      close={() => {
        if (!lock.current) close();
      }}
    >
      {!online && (
        <Note warning icon="wifi-off">
          Offline · Absensi tersimpan di perangkat.
        </Note>
      )}
      {shot ? (
        <View style={{ gap: 12 }}>
          <Image
            source={{ uri: shot.uri }}
            cachePolicy="none"
            contentFit="contain"
            style={{
              height: 210,
              width: "100%",
              borderRadius: 12,
              backgroundColor: t.soft,
            }}
          />
          {saving ? (
            <View style={{ ...row, gap: 9, justifyContent: "center" }}>
              <ActivityIndicator color={t.blue} />
              <T size={13}>
                {finding ? "Memperbarui lokasi…" : "Menyimpan absensi…"}
              </T>
            </View>
          ) : (
            <Button
              title="Coba simpan lagi"
              icon="check-circle"
              disabled={!fix}
              onPress={() => commit(shot)}
            />
          )}
        </View>
      ) : (
        <PhotoCapture
          label={label}
          onReady={cameraReady}
          gpsReady={!!fix && !finding}
          onPhoto={(uri, at) => {
            void commit({ uri, at });
          }}
        />
      )}
      {(finding || fix || locErr) && (
        <View
          style={{
            ...row,
            gap: 9,
            backgroundColor: t.soft,
            padding: 12,
            borderRadius: 9,
          }}
        >
          {finding ? (
            <ActivityIndicator size="small" color={t.blue} />
          ) : (
            <Icon
              name={fix ? "map-pin" : "alert-circle"}
              size={16}
              color={t.blue}
            />
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <T bold size={12}>
              {finding
                ? "Mendeteksi lokasi…"
                : fix
                  ? "Lokasi terdeteksi"
                  : "Lokasi belum tersedia"}
            </T>
            {fix && (
              <T size={11} color={t.sub}>
                {fix.point.latitude.toFixed(5)},{" "}
                {fix.point.longitude.toFixed(5)}
                {fix.point.accuracy != null
                  ? " · ±" + Math.round(fix.point.accuracy) + " m"
                  : ""}
              </T>
            )}
          </View>
        </View>
      )}
      {!!locErr && (
        <>
          <Note warning icon="map-pin">
            {locErr}
          </Note>
          <Button
            secondary
            title="Coba lokasi lagi"
            icon="crosshair"
            onPress={() => {
              void locate();
            }}
            disabled={finding}
          />
        </>
      )}
      {!!error && <Note warning>{error}</Note>}
    </Sheet>
  );
}
