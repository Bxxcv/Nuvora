import React from "react";
import { View, useWindowDimensions, type DimensionValue } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { row, useTheme } from "./UI";

// Render only while the actual resource is pending. Cached/offline content is never delayed.
export function LoadingSkeleton({
  kind,
  label,
}: {
  kind: "workspace" | "history" | "image" | "status";
  label: string;
}) {
  const t = useTheme(),
    reduced = useReducedMotion(),
    small = useWindowDimensions().width < 760;
  const fill = t.dark ? "#3a4c64" : "#d9e3f0";
  const bar = (width: DimensionValue, height: number, radius = 5) => (
    <View
      style={{ width, height, borderRadius: radius, backgroundColor: fill }}
    />
  );
  const rows = (
    <View style={{ gap: 0, backgroundColor: t.surface }}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{
            ...row,
            gap: 14,
            paddingHorizontal: 18,
            paddingVertical: 14,
            borderBottomWidth: 1,
            borderColor: t.line,
          }}
        >
          {bar(29, 29, 7)}
          <View style={{ flex: 2, gap: 5 }}>
            {bar("75%", 10)}
            {bar("40%", 7)}
          </View>
          <View style={{ flex: 1 }}>{bar("65%", 9)}</View>
          {bar(small ? 46 : 78, 18, 9)}
        </View>
      ))}
    </View>
  );
  const motion = reduced
    ? {}
    : {
        animationName: { from: { opacity: 0.55 }, to: { opacity: 1 } },
        animationDuration: 1300,
        animationTimingFunction: "ease-in-out" as const,
        animationDirection: "alternate" as const,
        animationIterationCount: "infinite" as const,
      };
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-busy={true}
      style={[
        kind === "workspace"
          ? { flex: 1, backgroundColor: t.bg }
          : kind === "image"
            ? {
                width: "100%",
                height: "100%",
                backgroundColor: fill,
                borderRadius: 8,
              }
            : kind === "status"
              ? {
                  width: 62,
                  height: 25,
                  borderRadius: 16,
                  backgroundColor: fill,
                }
              : {
                  width: "100%",
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderColor: t.edge,
                },
        motion,
      ]}
    >
      {kind === "workspace" ? (
        <View
          style={{
            padding: small ? 18 : 34,
            width: "100%",
            maxWidth: 1280,
            alignSelf: "center",
            gap: 22,
          }}
        >
          <View
            style={{
              ...row,
              justifyContent: "space-between",
              paddingVertical: 12,
            }}
          >
            {bar(112, 22)}
            {bar(34, 34, 17)}
          </View>
          {bar(137, 27)}
          {bar("100%", small ? 145 : 195, 16)}
          <View style={{ flexDirection: small ? "column" : "row", gap: 16 }}>
            {[0, 1].map((i) => (
              <View
                key={i}
                style={{
                  flex: small ? undefined : 1,
                  gap: 15,
                  backgroundColor: t.surface,
                  borderColor: t.line,
                  borderWidth: 1,
                  padding: 20,
                  borderRadius: 13,
                }}
              >
                {bar("45%", 16)}
                {bar("70%", 10)}
                {bar("100%", 32, 7)}
              </View>
            ))}
          </View>
          {rows}
        </View>
      ) : kind === "history" ? (
        rows
      ) : null}
    </Animated.View>
  );
}
