import React, { createContext, useContext, useState } from "react";
import Motion, { useReducedMotion } from "react-native-reanimated";
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  useWindowDimensions,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { SafeAreaView } from "react-native-safe-area-context";
export const blue = "#345fc3",
  ink = "#202e43",
  muted = "#617084",
  yellow = "#ffdf78";
export const Theme = createContext(false);
export const useTheme = () => {
  const dark = useContext(Theme);
  return {
    dark,
    ink: dark ? "#edf2f9" : ink,
    sub: dark ? "#acbbce" : muted,
    bg: dark ? "#151e2b" : "#f6f8fb",
    surface: dark ? "#1e2a3b" : "#ffffff",
    soft: dark ? "#253448" : "#f4f7fb",
    line: dark ? "#344358" : "#e3e9f0",
    edge: dark ? "#3b4c63" : "#cfd9e5",
    blue: dark ? "#a6c3ff" : blue,
    tint: dark ? "#2b3c59" : "#edf3fc",
  };
};
export const row: ViewStyle = { flexDirection: "row", alignItems: "center" };
export const between: ViewStyle = { ...row, justifyContent: "space-between" };
export const wrap: ViewStyle = {
  width: "100%",
  maxWidth: 1280,
  alignSelf: "center",
};
export const Icon = ({
  name,
  size = 18,
  color = ink,
}: {
  name: React.ComponentProps<typeof Feather>["name"];
  size?: number;
  color?: string;
}) => <Feather name={name} size={size} color={color} />;
export function T({
  children,
  size = 14,
  bold = false,
  display = false,
  color,
  style,
  lines,
}: {
  children: React.ReactNode;
  size?: number;
  bold?: boolean;
  display?: boolean;
  color?: string;
  style?: TextStyle | TextStyle[];
  lines?: number;
}) {
  const t = useTheme();
  return (
    <Text
      selectable={false}
      numberOfLines={lines}
      style={[
        {
          fontFamily: display ? "SpaceBold" : bold ? "DMBold" : "DM",
          fontSize: size,
          color: color || t.ink,
          letterSpacing: display ? -0.8 : 0,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
const MotionPressable = Motion.createAnimatedComponent(Pressable);
export function Tap({
  children,
  onPress,
  style = {},
  label,
  disabled = false,
  accessibilityState,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: ViewStyle | ViewStyle[];
  label?: string;
  disabled?: boolean;
  accessibilityState?: React.ComponentProps<typeof Pressable>["accessibilityState"];
}) {
  const reduced = useReducedMotion(),
    [pressed, P] = useState(false),
    [hovered, H] = useState(false);
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={accessibilityState ?? { disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => P(true)}
      onPressOut={() => P(false)}
      onHoverIn={() => H(true)}
      onHoverOut={() => H(false)}
      style={[
        style,
        { opacity: disabled ? 0.5 : pressed ? 0.8 : hovered ? 0.92 : 1 },
        !reduced && {
          transitionProperty: ["opacity", "transform"],
          transitionDuration: 140,
          transitionTimingFunction: "ease-out",
        },
        !disabled && pressed && !reduced && { transform: [{ scale: 0.975 }] },
      ]}
    >
      {children}
    </MotionPressable>
  );
}
export function Card({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderColor: t.edge,
          borderWidth: 1,
          borderRadius: 14,
          boxShadow: t.dark
            ? "0px 2px 8px rgba(5,13,24,0.16)"
            : "0px 3px 10px rgba(32,56,98,0.045)",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function Badge({
  children,
  tone = "green",
  dot = true,
}: {
  children: React.ReactNode;
  tone?: "green" | "yellow" | "blue" | "gray";
  dot?: boolean;
}) {
  const t = useTheme();
  const [bg, fg, stroke] = {
    green: t.dark
      ? ["#213c3c", "#a5d3c4", "#38544f"]
      : ["#eff6f3", "#386752", "#d4e4db"],
    yellow: t.dark
      ? ["#393526", "#dfc991", "#524a35"]
      : ["#f8f4e9", "#7d6636", "#e7dfc8"],
    blue: [t.tint, t.blue, t.line],
    gray: [t.soft, t.sub, t.line],
  }[tone];
  return (
    <View
      style={{
        ...row,
        gap: 6,
        alignSelf: "flex-start",
        maxWidth: "100%",
        backgroundColor: bg,
        borderColor: stroke,
        borderWidth: 1,
        borderRadius: 20,
        paddingHorizontal: 10,
        paddingVertical: 4,
      }}
    >
      {dot && (
        <View
          style={{ width: 6, height: 6, borderRadius: 4, backgroundColor: fg }}
        />
      )}
      <T size={11} bold color={fg} style={{ flexShrink: 1 }}>
        {children}
      </T>
    </View>
  );
}
export function BlockTitle({
  icon,
  title,
  small = false,
}: {
  icon: React.ComponentProps<typeof Feather>["name"];
  title: string;
  small?: boolean;
}) {
  const t = useTheme();
  return (
    <View style={{ ...row, gap: 10, flexShrink: 1 }}>
      <View
        style={{
          width: 33,
          height: 33,
          borderRadius: 8,
          backgroundColor: t.tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} color={t.blue} size={18} />
      </View>
      <T display size={small ? 18 : 21}>
        {title}
      </T>
    </View>
  );
}
export function Button({
  title,
  onPress,
  icon,
  secondary = false,
  disabled = false,
  busy = false,
}: {
  title: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Feather>["name"];
  secondary?: boolean;
  disabled?: boolean;
  busy?: boolean;
}) {
  const t = useTheme();
  return (
    <Tap
      label={title}
      onPress={onPress}
      disabled={disabled || busy}
      style={{
        ...row,
        gap: 9,
        justifyContent: "center",
        minHeight: 45,
        backgroundColor: secondary ? t.surface : blue,
        borderRadius: 8,
        borderWidth: 1.2,
        borderColor: secondary ? t.line : "#183bbd",
        paddingHorizontal: 15,
      }}
    >
      {busy ? (
        <ActivityIndicator size="small" color="white" />
      ) : (
        icon && (
          <Icon name={icon} size={17} color={secondary ? t.ink : "white"} />
        )
      )}
      <T bold color={secondary ? t.ink : "white"}>
        {title}
      </T>
    </Tap>
  );
}
export function Sheet({
  title,
  eyebrow = "NUVORA WORKSPACE",
  centered = false,
  close,
  children,
}: {
  title: string;
  eyebrow?: string;
  centered?: boolean;
  close: () => void;
  children: React.ReactNode;
}) {
  const t = useTheme(),
    { width, height } = useWindowDimensions(),
    reduced = useReducedMotion(),
    bottomSheet = width < 600 && !centered;
  return (
    <Modal
      transparent
      animationType={reduced ? "none" : "fade"}
      visible
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          justifyContent: bottomSheet ? "flex-end" : "center",
          alignItems: "center",
          backgroundColor: "#111a2b66",
          padding: bottomSheet ? 0 : width < 600 ? 14 : 20,
        }}
      >
        <Pressable
          accessibilityLabel="Tutup jendela"
          onPress={close}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView
          edges={["bottom"]}
          style={{
            width: "100%",
            maxWidth: 500,
            maxHeight: height * 0.91,
            borderRadius: 18,
            borderBottomLeftRadius: bottomSheet ? 0 : 18,
            borderBottomRightRadius: bottomSheet ? 0 : 18,
            borderColor: t.edge,
            borderWidth: 1.4,
            backgroundColor: t.surface,
            overflow: "hidden",
            boxShadow: "3px 4px 0px #202321",
          }}
        >
          <View
            style={{
              ...between,
              padding: 23,
              paddingBottom: 17,
              borderBottomWidth: 1,
              borderColor: t.line,
            }}
          >
            <View style={{ gap: 4 }}>
              <T bold color={t.blue} size={10} style={{ letterSpacing: 1.6 }}>
                {eyebrow}
              </T>
              <T display size={25}>
                {title}
              </T>
            </View>
            <Tap
              label="Tutup"
              onPress={close}
              style={{ padding: 8, backgroundColor: t.soft, borderRadius: 20 }}
            >
              <Icon name="x" color={t.ink} />
            </Tap>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 23, gap: 17 }}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Note({
  children,
  icon = "info",
  warning = false,
  alert = false,
}: {
  children: React.ReactNode;
  icon?: React.ComponentProps<typeof Feather>["name"];
  warning?: boolean;
  alert?: boolean;
}) {
  return (
    <View
      accessibilityRole={alert ? "alert" : undefined}
      accessibilityLiveRegion={alert ? "polite" : undefined}
      style={{
        flexDirection: "row",
        gap: 10,
        backgroundColor: warning ? "#fff1d0" : "#edf1ff",
        padding: 13,
        borderRadius: 8,
      }}
    >
      <Icon name={icon} color={warning ? "#876019" : blue} size={16} />
      <T
        size={12}
        color={warning ? "#775517" : "#3d5085"}
        style={{ flex: 1, lineHeight: 18 }}
      >
        {children}
      </T>
    </View>
  );
}
