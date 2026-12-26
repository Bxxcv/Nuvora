import React from "react";
import { ActivityIndicator, View } from "react-native";
import { Button, Icon, Note, T, row } from "./UI";

export type CaptureProps = {
  label: string;
  gpsReady: boolean;
  onReady: () => void;
  onPhoto: (uri: string, at: number) => void;
};

export function CameraFrame({
  children,
  ready,
  error,
  working,
  gpsReady,
  label,
  capture,
  retry,
}: {
  children?: React.ReactNode;
  ready: boolean;
  error: string;
  working: boolean;
  gpsReady: boolean;
  label: string;
  capture: () => void;
  retry: () => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          width: "100%",
          alignSelf: "center",
          aspectRatio: 4 / 3,
          backgroundColor: "#162338",
          borderRadius: 14,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
        {!ready && (
          <View style={{ position: "absolute", alignItems: "center", gap: 10 }}>
            {error ? (
              <Icon name="camera-off" color="#b7c9e2" size={26} />
            ) : (
              <ActivityIndicator color="#b7c9e2" />
            )}
            <T size={12} color="#e3edfb">
              {error ? "Kamera belum aktif" : "Menyiapkan kamera…"}
            </T>
          </View>
        )}
        {ready && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              alignSelf: "center",
              top: 12,
              ...row,
              gap: 6,
              paddingHorizontal: 9,
              paddingVertical: 5,
              borderRadius: 12,
              backgroundColor: "#132239bb",
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: "#addbd0",
              }}
            />
            <T size={9} bold color="white" style={{ letterSpacing: 1 }}>
              KAMERA LIVE
            </T>
          </View>
        )}
        {["tl", "tr", "bl", "br"].map((corner) => (
          <View
            key={corner}
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 22,
              height: 22,
              borderColor: "#dceaffaa",
              ...(corner[0] === "t"
                ? { top: "18%", borderTopWidth: 2 }
                : { bottom: "18%", borderBottomWidth: 2 }),
              ...(corner[1] === "l"
                ? { left: "21%", borderLeftWidth: 2 }
                : { right: "21%", borderRightWidth: 2 }),
            }}
          />
        ))}
      </View>
      {error ? (
        <>
          <Note warning icon="camera-off">
            {error}
          </Note>
          <Button
            secondary
            title="Coba kamera lagi"
            icon="rotate-ccw"
            onPress={retry}
          />
        </>
      ) : (
        <Button
          title={working ? "Memproses foto…" : `Potret & absen ${label}`}
          icon="camera"
          onPress={capture}
          disabled={!ready || !gpsReady}
          busy={working}
        />
      )}
    </View>
  );
}
