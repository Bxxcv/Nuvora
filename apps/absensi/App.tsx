import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
  createContext,
  useContext,
} from "react";
import {
  View,
  Platform,
  TextInput,
  useWindowDimensions,
  Animated,
  Easing,
  Pressable,
  AppState,
  StatusBar,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { NavigationContainer } from "@react-navigation/native";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
  type BottomTabScreenProps,
} from "@react-navigation/bottom-tabs";
import { Image } from "expo-image";
import { useFonts } from "expo-font";
import Feather from "@expo/vector-icons/Feather";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { useConnection } from "./lib/useConnection";
import AsyncStorage from "@react-native-async-storage/async-storage";
import LoginGate from "./components/LoginGate";
import { getSupabase } from "./src/lib/supabase";
import { apiGet } from "./src/lib/api";
import type { Profile } from "./src/types";
import Workspace, {
  type Page,
  type Props as WorkspaceProps,
} from "./screens/Workspace";
import Attendance from "./screens/Attendance";
import PermissionSetup, {
  inspectDeviceAccess,
  needsAccessSetup,
  setupKey,
  type DeviceAccess,
} from "./components/PermissionSetup";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import {
  T,
  Icon,
  Tap,
  Sheet,
  Note,
  Button,
  Theme,
  useTheme,
  row,
  between,
  blue,
  ink,
  Badge,
} from "./components/UI";
import {
  Avatar,
  avatarChoices,
  isAvatarId,
  type AvatarId,
} from "./components/Art";
import type { DateRange } from "./components/ScheduleFilter";
import {
  Entry,
  Workday,
  group,
  keyDay,
  dateText,
  clock,
  status,
  statusLabel,
  REGULAR_START,
  lateMinutes,
} from "./lib/model";
import { readEvents, cleanup, photo } from "./lib/store";
import { syncQueue } from "./lib/sync";
const logo = require("./assets/images/nuvora-mark.png"),
  tabs: Page[] = ["Beranda", "Riwayat", "Jadwal"],
  icons = { Beranda: "grid", Riwayat: "clock", Jadwal: "calendar" } as const;
type Routes = Record<Page, { range: DateRange } | undefined>;
const Tab = createBottomTabNavigator<Routes>();
const ToggleTheme = createContext<() => void>(() => {});
const C = createContext<
  | (Omit<WorkspaceProps, "page" | "go"> & {
      read: boolean;
      avatarId: AvatarId;
    })
  | null
>(null);
function useWorkspace() {
  const state = useContext(C);
  if (!state) throw new Error("Workspace provider is missing");
  return state;
}
function Brand({ size = 34 }: { size?: number }) {
  return (
    <View style={{ ...row, gap: 9 }}>
      <Image
        source={logo}
        contentFit="contain"
        style={{ width: size + 1, height: size }}
      />
      <T display size={size - 2} style={{ letterSpacing: -1.9 }}>
        Nuvora
      </T>
    </View>
  );
}
function Splash({ onEnter }: { onEnter: () => void }) {
  const t = useTheme(),
    reduced = useReducedMotion(),
    { width, height } = useWindowDimensions();
  const timeline = useRef(new Animated.Value(0)).current;
  // The hand movement is encoded in the illustration itself, so a late layer or
  // a missing browser animation API can never leave a stationary pasted-on paw.
  const [compat, setCompat] = useState(false),
    [greeted, setGreeted] = useState(false);
  const duration = 2600; // One wave; never wait for image loading to start the exit timer.
  const [artState, setArtState] = useState<"pending" | "visible" | "fallback">(
    "pending",
  );
  useEffect(() => {
    const deadline = setTimeout(onEnter, duration);
    return () => clearTimeout(deadline);
  }, [onEnter, duration]);
  const onArtError = () => {
    if (!compat) {
      setCompat(true);
      setArtState("pending");
    } else setArtState("fallback");
  };
  const greet = () => setGreeted(true);
  const w = Math.min(width - 68, height < 500 ? 158 : 324),
    h = (w * 1244) / 1599 + 6;
  const arch = {
    borderTopLeftRadius: w / 2,
    borderTopRightRadius: w / 2,
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
  };
  const line = t.dark ? "#6580a4" : "#8da8c9",
    paper = t.dark ? "#202e41" : "#f2f6fc";
  useEffect(() => {
    if (reduced) {
      timeline.setValue(1);
      return;
    }
    // Only the title and progress bar use this clock; waving starts on image decode.
    if (
      Platform.OS === "web" &&
      typeof Element.prototype.animate === "function"
    ) {
      const parts = ["title", "progress"].map((k) =>
        document.getElementById("nuvora-intro-" + k),
      );
      if (parts.every(Boolean)) {
        const opts: KeyframeAnimationOptions = { duration, fill: "both" };
        const animations = parts.map((node, i) => {
          if (i === 0)
            return node!.animate(
              [
                { opacity: 0.8, transform: "translate3d(0,5px,0)" },
                { opacity: 1, transform: "translate3d(0,0,0)", offset: 0.62 },
                { opacity: 1, transform: "translate3d(0,0,0)" },
              ],
              { ...opts, easing: "ease-out" },
            );
          return node!.animate(
            [
              { transform: "translate3d(-100%,0,0)" },
              { transform: "translate3d(0,0,0)" },
            ],
            opts,
          );
        });
        return () => animations.forEach((a) => a.cancel());
      }
    }
    timeline.setValue(0);
    const film = Animated.timing(timeline, {
      toValue: 1,
      duration,
      easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web",
    });
    film.start();
    return () => film.stop();
  }, [reduced, timeline, duration]);
  const phase = (stops: number[], out: number[]) =>
    timeline.interpolate({
      inputRange: stops,
      outputRange: out,
      extrapolate: "clamp",
    });
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: paper }}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          overflow: "hidden",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: "8%",
            right: "8%",
            top: "50%",
            height: 1,
            backgroundColor: t.dark ? "#2f4057" : "#e1e8f3",
          }}
        />
        <View
          style={{
            alignItems: "center",
            backgroundColor: paper,
            paddingHorizontal: 16,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sapa Nubi"
            onPress={greet}
            style={({ pressed }) => ({
              alignItems: "center",
              opacity: pressed ? 0.86 : 1,
            })}
          >
            <View
              style={{
                width: w + 14,
                height: h + 8,
                ...arch,
                borderWidth: 1,
                borderColor: line,
                backgroundColor: t.dark ? "#9dafc7" : "#d4e1f1",
                padding: 5,
                boxShadow: "0px 7px 19px rgba(27,51,85,0.08)",
              }}
            >
              <View
                style={{
                  flex: 1,
                  ...arch,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: line,
                  backgroundColor: "#d6e5f5",
                }}
              >
                <Image
                  key={compat ? "gif" : "webp"}
                  nativeID="nuvora-hello-animation"
                  source={
                    compat
                      ? require("./assets/images/nubi-wave-compat.gif")
                      : require("./assets/images/nubi-wave.webp")
                  }
                  accessibilityLabel="Nubi tersenyum dan melambaikan tangan"
                  contentFit="fill"
                  loading="eager"
                  priority="high"
                  autoplay
                  useAppleWebpCodec={false}
                  cachePolicy="disk"
                  transition={0}
                  onLoad={() => setArtState("visible")}
                  onError={onArtError}
                  style={{
                    position: "absolute",
                    width: "100%",
                    height: "100%",
                  }}
                />
                {artState === "fallback" && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: 0,
                      right: 0,
                      top: 0,
                      bottom: 0,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 9,
                      backgroundColor: "#d6e5f5",
                    }}
                  >
                    <Image source={logo} style={{ width: 54, height: 49 }} />
                  </View>
                )}
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: "21%",
                    top: "15%",
                    transform: [{ rotate: "-8deg" }],
                  }}
                >
                  <T display size={w < 200 ? 14 : 21} color="#355779">
                    {greeted ? "Halo juga!" : "Halo!"}
                  </T>
                </View>
                {artState === "pending" && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: "absolute",
                      left: 0,
                      top: 0,
                      right: 0,
                      bottom: 0,
                    }}
                  >
                    <LoadingSkeleton
                      kind="image"
                      label="Memuat ilustrasi pembuka"
                    />
                  </View>
                )}
              </View>
            </View>
            <View
              style={{
                width: w + 28,
                height: 7,
                borderRadius: 3,
                borderWidth: 1,
                borderColor: line,
                backgroundColor: t.dark ? "#94aac5" : "#bdcfe4",
              }}
            />
          </Pressable>
          <Animated.View
            nativeID="nuvora-intro-title"
            style={{
              alignItems: "center",
              marginTop: height < 500 ? 10 : 27,
              opacity: phase([0, 0.17, 0.45, 1], [0.8, 0.9, 1, 1]),
              transform: [{ translateY: phase([0, 0.44, 1], [7, 0, 0]) }],
            }}
          >
            <T bold size={9} color={t.sub} style={{ letterSpacing: 2.6 }}>
              RUANG KARYAWAN
            </T>
            <View style={{ ...row, gap: 10, marginTop: 6 }}>
              <Image
                source={logo}
                contentFit="contain"
                style={{ width: 35, height: 34 }}
              />
              <T display size={44} style={{ letterSpacing: -2.5 }}>
                Nuvora
              </T>
            </View>
            <T size={13} color={t.sub} style={{ marginTop: 4 }}>
              Selamat datang di ruang kerjamu.
            </T>
          </Animated.View>
          <View
            style={{
              width: 100,
              height: 3,
              backgroundColor: t.dark ? "#3b4e65" : "#d9e3ef",
              borderRadius: 2,
              overflow: "hidden",
              marginTop: height < 500 ? 12 : 24,
            }}
          >
            <Animated.View
              nativeID="nuvora-intro-progress"
              style={{
                width: 100,
                height: 3,
                borderRadius: 2,
                backgroundColor: t.blue,
                transform: [{ translateX: phase([0, 1], [-100, 0]) }],
              }}
            />
          </View>
          <Tap
            label="Lewati animasi pembuka"
            onPress={onEnter}
            style={{
              ...row,
              gap: 6,
              marginTop: 7,
              minHeight: 42,
              paddingHorizontal: 14,
            }}
          >
            <T size={12} color={t.sub}>
              Lewati intro
            </T>
            <Icon name="arrow-right" size={13} color={t.sub} />
          </Tap>
        </View>
      </View>
    </SafeAreaView>
  );
}
function Header({ state, navigation }: BottomTabBarProps) {
  const { width } = useWindowDimensions(),
    small = width < 760,
    t = useTheme();
  const active = state.routes[state.index].name;
  const links = tabs.map((n) => (
    <Tap
      key={n}
      onPress={() => navigation.navigate(n)}
      label={n}
      style={{
        ...row,
        justifyContent: "center",
        gap: 8,
        backgroundColor: active === n ? t.tint : "transparent",
        paddingHorizontal: small ? 12 : 16,
        paddingVertical: 9,
        borderRadius: 7,
        flexDirection: small ? "column" : "row",
        ...(small ? { flex: 1, gap: 3 } : {}),
      }}
    >
      <Icon
        name={icons[n]}
        size={small ? 19 : 16}
        color={active === n ? t.blue : t.sub}
      />
      <T bold size={small ? 10 : 13} color={active === n ? t.blue : t.sub}>
        {n}
      </T>
    </Tap>
  ));
  if (small)
    return (
      <SafeAreaView
        edges={["bottom"]}
        style={{
          backgroundColor: t.surface,
          borderTopWidth: 1,
          borderColor: t.line,
        }}
      >
        <View
          style={{ ...row, paddingHorizontal: 14, paddingVertical: 5, gap: 6 }}
        >
          {links}
        </View>
      </SafeAreaView>
    );
  return (
    <View
      style={{
        backgroundColor: t.surface,
        borderBottomWidth: 1.2,
        borderColor: t.edge,
      }}
    >
      <View
        style={{
          ...between,
          width: "100%",
          maxWidth: 1360,
          alignSelf: "center",
          height: 76,
          paddingHorizontal: width > 1440 ? 48 : width > 1000 ? 52 : 28,
        }}
      >
        <Tap
          label="Nuvora, beranda"
          onPress={() => navigation.navigate("Beranda")}
        >
          <Brand />
        </Tap>
        <View style={{ ...row, gap: 4 }}>{links}</View>
        <ProfileNav />
      </View>
    </View>
  );
}
function ProfileNav() {
  const toggle = useContext(ToggleTheme);
  const c = useWorkspace(),
    t = useTheme(),
    { width } = useWindowDimensions();
  return (
    <View style={{ ...row, gap: width < 760 ? 7 : 13 }}>
      <Tap
        label={t.dark ? "Aktifkan tema terang" : "Aktifkan tema gelap"}
        onPress={toggle}
        style={{
          width: 36,
          height: 36,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 10,
          backgroundColor: t.soft,
          borderWidth: 1,
          borderColor: t.line,
        }}
      >
        <Icon name={t.dark ? "sun" : "moon"} size={17} color={t.ink} />
      </Tap>
      <Tap
        label="Notifikasi"
        onPress={() => c.open("notifications")}
        style={{
          position: "relative",
          height: 34,
          width: 34,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="bell" size={20} color={t.ink} />
        {!c.read && (
          <View
            style={{
              position: "absolute",
              right: 6,
              top: 5,
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: "#edba3d",
              borderWidth: 1,
              borderColor: t.surface,
            }}
          />
        )}
      </Tap>
      <View style={{ width: 1, height: 27, backgroundColor: t.line }} />
      <Tap
        label="Profil karyawan"
        onPress={() => c.open("profile")}
        style={{ ...row, gap: 9 }}
      >
        <View
          style={{
            borderRadius: 25,
            borderWidth: 1,
            borderColor: t.edge,
            overflow: "hidden",
          }}
        >
          <Avatar size={34} id={c.avatarId} />
        </View>
        {width >= 900 && (
          <View style={{ gap: 1 }}>
            <T bold size={12}>
              {c.name}
            </T>
            <T size={10} color={t.sub}>
              Akun demo
            </T>
          </View>
        )}
        {width >= 760 && <Icon name="chevron-down" color={t.sub} size={13} />}
      </Tap>
      <Tap
        label="Keluar akun"
        onPress={async () => {
          try {
            await getSupabase().auth.signOut();
          } catch {}
          if (Platform.OS === "web") window.location.reload();
        }}
        style={{
          height: 34,
          width: 34,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 10,
          backgroundColor: t.soft,
          borderWidth: 1,
          borderColor: t.line,
        }}
      >
        <Icon name="log-out" size={16} color={t.ink} />
      </Tap>
    </View>
  );
}
function Screen({ route, navigation }: BottomTabScreenProps<Routes>) {
  const c = useWorkspace(),
    { width } = useWindowDimensions(),
    t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {width < 760 && (
        <View
          style={{
            ...between,
            height: 63,
            paddingHorizontal: 19,
            backgroundColor: t.surface,
            borderBottomWidth: 1,
            borderColor: t.edge,
          }}
        >
          <Tap onPress={() => navigation.navigate("Beranda")}>
            <Brand size={29} />
          </Tap>
          <ProfileNav />
        </View>
      )}
      <Workspace
        page={route.name}
        {...c}
        requestedRange={route.params?.range}
        go={(p, range) =>
          range ? navigation.navigate(p, { range }) : navigation.navigate(p)
        }
      />
    </View>
  );
}
function Detail({ d, close }: { d: Workday; close: () => void }) {
  const t = useTheme(),
    [photos, P] = useState<Record<string, string | null>>({}),
    [err, E] = useState(false);
  useEffect(() => {
    let live = true;
    Promise.all(
      [d.start, d.end]
        .filter(Boolean)
        .map(async (e) => [e!.id, await photo(e!.id)]),
    )
      .then((rs) => {
        if (live) P(Object.fromEntries(rs));
      })
      .catch(() => {
        if (live) E(true);
      });
    // An open detail view must also release expired images without refreshing the archive.
    const expiry = setInterval(() => {
      const expired = [d.start, d.end]
        .filter((e) => e && e.expires <= Date.now())
        .map((e) => e!.id);
      if (expired.length)
        P((current) => {
          if (!expired.some((id) => current[id])) return current;
          const next = { ...current };
          expired.forEach((id) => delete next[id]);
          return next;
        });
    }, 60000);
    return () => {
      live = false;
      clearInterval(expiry);
    };
  }, [d]);
  return (
    <Sheet title="Detail kehadiran" close={close}>
      <View style={{ ...between, flexWrap: "wrap", gap: 8 }}>
        <T bold size={15}>
          {dateText(d.day, {
            weekday: "long",
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </T>
        <Badge tone={status(d) === "Tepat waktu" ? "green" : "yellow"}>
          {statusLabel(d)}
        </Badge>
      </View>
      {d.start && lateMinutes(d) > 0 && (
        <View style={{ ...row, gap: 7, flexWrap: "wrap" }}>
          <Icon name="clock" size={14} color={t.sub} />
          <T size={12} color={t.sub}>
            Awal shift {REGULAR_START} WIB · Masuk {clock(d.start.at)} WIB
          </T>
        </View>
      )}
      {[d.start, d.end].map((e, i) => (
        <View
          key={i}
          style={{
            backgroundColor: t.soft,
            borderWidth: 1,
            borderColor: t.line,
            borderRadius: 10,
            padding: 14,
            gap: 10,
          }}
        >
          <View style={between}>
            <T bold>{i ? "Absen pulang" : "Absen masuk"}</T>
            <T display size={19}>
              {e ? clock(e.at) + " WIB" : "Belum tercatat"}
            </T>
          </View>
          {e && (
            <View style={{ ...row, gap: 13 }}>
              {!e.sample &&
              e.expires > Date.now() &&
              !err &&
              !(e.id in photos) ? (
                <View style={{ width: 64, height: 64 }}>
                  <LoadingSkeleton kind="image" label="Memuat foto kehadiran" />
                </View>
              ) : photos[e.id] && e.expires > Date.now() ? (
                <Image
                  source={{ uri: photos[e.id]! }}
                  cachePolicy="none"
                  contentFit="cover"
                  style={{ height: 64, width: 64, borderRadius: 8 }}
                />
              ) : (
                <View
                  style={{
                    width: 56,
                    height: 56,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: t.surface,
                    borderRadius: 8,
                  }}
                >
                  <Icon name="user" size={24} color={t.sub} />
                </View>
              )}
              <View style={{ flex: 1, gap: 3 }}>
                <T bold size={12}>
                  {e.point.demo
                    ? "Kantor pusat · Lokasi demo"
                    : "Lokasi perangkat"}
                </T>
                <T size={11} color={t.sub}>
                  {e.point.latitude.toFixed(5)}, {e.point.longitude.toFixed(5)}
                </T>
                <T size={10} color={t.sub}>
                  {e.sample
                    ? "Contoh riwayat · Tanpa foto"
                    : e.expires <= Date.now()
                      ? "Foto kedaluwarsa"
                      : "Foto tersedia sampai " + dateText(keyDay(e.expires))}
                </T>
              </View>
            </View>
          )}
        </View>
      ))}
      {err && <Note warning>Foto tidak dapat dibaca dari perangkat ini.</Note>}
      <Note icon="shield" warning={!!(d.start?.syncIssue || d.end?.syncIssue)}>
        {d.start?.syncIssue || d.end?.syncIssue
          ? "Tersimpan di perangkat. Cadangan server ditolak dan perlu diperiksa."
          : d.start?.sample
            ? "Catatan contoh akun demo."
            : [d.start, d.end].filter(Boolean).every((e) => e?.synced)
              ? "Absensi tersimpan di perangkat dan server."
              : "Absensi tersimpan di database perangkat ini."}
      </Note>
    </Sheet>
  );
}
function Application({
  introDone,
  fontsReady,
  enter,
}: {
  introDone: boolean;
  fontsReady: boolean;
  enter: () => void;
}) {
  const t = useTheme(),
    reducePageMotion = useReducedMotion(),
    { width } = useWindowDimensions(),
    [rows, R] = useState<Entry[]>([]),
    [loaded, L] = useState(false),
    [fail, F] = useState(false),
    [name, N] = useState("Arya Pratama"),
    [draft, D] = useState(name),
    [avatarId, setAvatarId] = useState<AvatarId>("arya"),
    [draftAvatar, setDraftAvatar] = useState<AvatarId>("arya"),
    [showAvatars, setShowAvatars] = useState(false),
    [savingProfile, setSavingProfile] = useState(false),
    [modal, M] = useState(""),
    [initialAccess, setInitialAccess] = useState<DeviceAccess>({
      camera: "unknown",
      location: "unknown",
    }),
    [afterSetup, setAfterSetup] = useState<"home" | "attendance" | "profile">(
      "home",
    ),
    [selected, S] = useState<Workday | null>(null),
    [read, B] = useState(false),
    [saved, V] = useState<Entry | null>(null),
    [profileError, PE] = useState(""),
    { online, checkingConnection } = useConnection();
  const setupChoice = useRef<string | null>(null),
    opening = useRef(0);
  const refresh = async () => {
    await cleanup();
    R(await readEvents());
  };
  const init = async () => {
    try {
      F(false);
      await refresh();
      const [profile, access] = await Promise.all([
        AsyncStorage.getMany(["nuvora.name", "nuvora.avatar", setupKey]),
        inspectDeviceAccess(),
      ]);
      setupChoice.current = profile[setupKey];
      if (
        setupChoice.current !== "later" &&
        needsAccessSetup(access, setupChoice.current)
      ) {
        setInitialAccess(access);
        setAfterSetup("home");
        M("permissions");
      }
      if (profile["nuvora.name"]) N(profile["nuvora.name"]!);
      if (isAvatarId(profile["nuvora.avatar"]))
        setAvatarId(profile["nuvora.avatar"]);
      B(!!(await AsyncStorage.getItem("nuvora.notifications")));
      L(true);
    } catch {
      F(true);
    }
  };
  useEffect(() => {
    init();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") refresh().catch(() => F(true));
    });
    const timer = setInterval(
      () => {
        if (
          AppState.currentState === "background" ||
          (Platform.OS === "web" && document.hidden)
        )
          return;
        cleanup().catch(() => F(true));
        syncQueue();
      },
      60000 + Math.floor(Math.random() * 12000),
    );
    if (Platform.OS === "web") {
      document.title = "Nuvora — Ruang Karyawan";
      if ("serviceWorker" in navigator)
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  useEffect(() => {
    if (online && loaded) {
      const tm = setTimeout(() => syncQueue(), 500 + Math.random() * 3500);
      return () => clearTimeout(tm);
    }
  }, [online, loaded, rows[0]?.id]);
  const days = useMemo(() => group(rows), [rows]),
    today = days.find((d) => d.day === keyDay());
  async function open(s: string) {
    const ticket = ++opening.current;
    if (s === "attendance" || s === "permissions") {
      const access = await inspectDeviceAccess();
      if (ticket !== opening.current) return;
      if (
        s === "permissions" ||
        needsAccessSetup(access, setupChoice.current)
      ) {
        setInitialAccess(access);
        setAfterSetup(s === "attendance" ? "attendance" : "profile");
        M("permissions");
        return;
      }
    }
    if (s === "today" && today) {
      S(today);
      M("detail");
    } else {
      if (s === "profile") {
        D(name);
        setDraftAvatar(avatarId);
        setShowAvatars(false);
        PE("");
      }
      M(s);
    }
  }
  const c = {
    name,
    avatarId,
    days,
    online,
    checkingConnection,
    go: () => {},
    open,
    detail: (d: Workday) => {
      S(d);
      M("detail");
    },
    refresh,
    read,
  };
  const close = () => {
    opening.current++;
    M("");
  };
  const finishSetup = (granted: boolean) => {
    const choice = granted ? "ready" : "later";
    setupChoice.current = choice;
    AsyncStorage.setItem(setupKey, choice).catch(() => {});
    M(
      afterSetup === "profile"
        ? "profile"
        : granted && afterSetup === "attendance"
          ? "attendance"
          : "",
    );
  };
  if (fail)
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          padding: 30,
          gap: 16,
          backgroundColor: t.bg,
        }}
      >
        <Note warning>Penyimpanan belum tersedia.</Note>
        <T>Izinkan penyimpanan, tutup tab Nuvora lain, lalu coba lagi.</T>
        <Button title="Coba lagi" onPress={init} />
      </View>
    );
  if (!introDone) return <Splash onEnter={enter} />;
  if (!loaded || !fontsReady)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <LoadingSkeleton kind="workspace" label="Memuat ruang kerja" />
      </SafeAreaView>
    );
  return (
    <C.Provider value={c}>
      <SafeAreaView
        edges={["top", "left", "right"]}
        style={{ flex: 1, backgroundColor: t.bg }}
      >
        <StatusBar barStyle={t.dark ? "light-content" : "dark-content"} />
        <NavigationContainer>
          <Tab.Navigator
            tabBar={(p) => <Header {...p} />}
            screenOptions={{
              headerShown: false,
              tabBarPosition: width < 760 ? "bottom" : "top",
              animation: reducePageMotion ? "none" : "fade",
              transitionSpec: {
                animation: "timing",
                config: { duration: 180, easing: Easing.out(Easing.cubic) },
              },
              sceneStyle: { backgroundColor: t.bg },
            }}
          >
            {tabs.map((k) => (
              <Tab.Screen key={k} name={k} component={Screen} />
            ))}
          </Tab.Navigator>
        </NavigationContainer>
        {modal === "permissions" && (
          <PermissionSetup initial={initialAccess} finish={finishSetup} />
        )}
        {modal === "attendance" && (
          <Attendance
            online={online}
            kind={today?.start ? "out" : "in"}
            close={close}
            onSaved={(e) => {
              R((v) => [e, ...v.filter((r) => r.id !== e.id)].slice(0, 6));
              V(e);
              M("success");
            }}
          />
        )}
        {modal === "success" && saved && (
          <Sheet title="Kehadiran tercatat!" close={close}>
            <View style={{ alignItems: "center", gap: 12, padding: 10 }}>
              <View
                style={{
                  padding: 15,
                  borderRadius: 35,
                  backgroundColor: "#e7f5e5",
                }}
              >
                <Icon name="check" size={32} color="#387742" />
              </View>
              <T display size={33}>
                {clock(saved.at)} WIB
              </T>
              <T color={t.sub}>
                Absen {saved.kind === "in" ? "masuk" : "pulang"} tersimpan.
              </T>
              {saved.kind === "in" && (
                <Badge
                  tone={
                    status({ day: saved.day, start: saved }) === "Terlambat"
                      ? "yellow"
                      : "green"
                  }
                >
                  {statusLabel({ day: saved.day, start: saved })}
                </Badge>
              )}
            </View>
            {saved.offline && (
              <Note icon="wifi-off">Tersimpan di perangkat saat offline.</Note>
            )}
            <Button
              title="Lihat bukti kehadiran"
              icon="file-text"
              onPress={() => {
                S(group(rows).find((d) => d.day === saved.day)!);
                M("detail");
              }}
            />
          </Sheet>
        )}
        {modal === "detail" && selected && (
          <Detail d={selected} close={close} />
        )}
        {modal === "profile" && (
          <Sheet
            title="Profil karyawan"
            close={() => {
              if (!savingProfile) close();
            }}
          >
            <View style={{ ...row, gap: 13 }}>
              <Tap
                label="Ganti ikon profil"
                disabled={savingProfile}
                onPress={() => setShowAvatars((v) => !v)}
                style={{ width: 62, height: 62 }}
              >
                <View
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 31,
                    overflow: "hidden",
                    borderWidth: 1,
                    borderColor: t.line,
                  }}
                >
                  <Avatar size={60} id={draftAvatar} />
                </View>
                <View
                  style={{
                    position: "absolute",
                    bottom: -1,
                    right: -1,
                    width: 21,
                    height: 21,
                    borderRadius: 11,
                    borderWidth: 2,
                    borderColor: t.surface,
                    backgroundColor: blue,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="edit-2" size={10} color="white" />
                </View>
              </Tap>
              <View style={{ gap: 4, flex: 1, minWidth: 0 }}>
                <T display size={22} lines={1}>
                  {name}
                </T>
                <View style={{ ...row, gap: 9, flexWrap: "wrap" }}>
                  <Badge tone="yellow">Akun demo</Badge>
                  <Tap
                    disabled={savingProfile}
                    onPress={() => setShowAvatars((v) => !v)}
                    style={{ paddingVertical: 3 }}
                  >
                    <T bold size={12} color={t.blue}>
                      {showAvatars ? "Tutup pilihan" : "Ganti ikon"}
                    </T>
                  </Tap>
                </View>
              </View>
            </View>
            {showAvatars && (
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel="Pilihan ikon profil"
                style={{
                  gap: 12,
                  padding: 10,
                  borderWidth: 1,
                  borderColor: t.line,
                  borderRadius: 11,
                  backgroundColor: t.soft,
                }}
              >
                {[0, 1].map((index) => (
                  <View key={index}>
                    <View style={{ ...row, gap: 3 }}>
                      {avatarChoices
                        .slice(index * 5, index * 5 + 5)
                        .map((option, column) => {
                          const active = option.id === draftAvatar,
                            size = width < 360 ? 34 : width < 420 ? 40 : 46;
                          return (
                            <Pressable
                              key={option.id}
                              accessibilityRole="radio"
                              accessibilityLabel={`Pilih ikon profil ${index * 5 + column + 1}`}
                              accessibilityState={{ checked: active }}
                              aria-checked={active}
                              disabled={savingProfile}
                              onPress={() => setDraftAvatar(option.id)}
                              style={({ pressed }) => ({
                                flex: 1,
                                minWidth: 0,
                                alignItems: "center",
                                gap: 4,
                                paddingVertical: 2,
                                opacity: pressed ? 0.75 : 1,
                              })}
                            >
                              <View
                                style={{
                                  width: size + 6,
                                  height: size + 6,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderWidth: 2,
                                  borderRadius: (size + 6) / 2,
                                  borderColor: active ? t.blue : "transparent",
                                }}
                              >
                                <View
                                  style={{
                                    width: size,
                                    height: size,
                                    borderRadius: size / 2,
                                    overflow: "hidden",
                                  }}
                                >
                                  <Avatar id={option.id} size={size} />
                                </View>
                                {active && (
                                  <View
                                    style={{
                                      position: "absolute",
                                      right: -2,
                                      bottom: -1,
                                      width: 14,
                                      height: 14,
                                      borderRadius: 7,
                                      borderWidth: 1,
                                      borderColor: t.surface,
                                      backgroundColor: blue,
                                      alignItems: "center",
                                      justifyContent: "center",
                                    }}
                                  >
                                    <Icon name="check" size={9} color="white" />
                                  </View>
                                )}
                              </View>
                            </Pressable>
                          );
                        })}
                    </View>
                  </View>
                ))}
              </View>
            )}
            <T bold size={12}>
              Nama tampilan
            </T>
            <TextInput
              accessibilityLabel="Nama tampilan"
              accessibilityHint="Nama ini tampil di beranda aplikasi. Isi 2 sampai 35 karakter."
              value={draft}
              onChangeText={(value) => { D(value); PE(""); }}
              autoComplete="name"
              autoCapitalize="words"
              autoCorrect={false}
              maxLength={35}
              returnKeyType="done"
              style={{
                color: t.ink,
                fontFamily: "DM",
                borderWidth: 1,
                borderColor: t.line,
                borderRadius: 8,
                padding: 12,
                fontSize: 15,
                backgroundColor: t.soft,
              }}
            />
            <View style={{ gap: 10 }}>
              {[
                ["ID karyawan", "NV–0012"],
                ["Divisi", "Produk & Desain"],
                ["Lokasi kerja", "Kantor pusat, Jakarta Selatan"],
              ].map(([k, v]) => (
                <View key={k} style={between}>
                  <T color={t.sub} size={12}>
                    {k}
                  </T>
                  <T bold size={12}>
                    {v}
                  </T>
                </View>
              ))}
            </View>

            <Tap
              label="Atur izin perangkat"
              disabled={savingProfile}
              onPress={() => open("permissions")}
              style={{ ...between, paddingVertical: 6 }}
            >
              <View style={{ ...row, gap: 8 }}>
                <Icon name="shield" size={15} color={t.blue} />
                <T bold size={12} color={t.blue}>
                  Izin perangkat
                </T>
              </View>
              <Icon name="chevron-right" size={14} color={t.sub} />
            </Tap>
            {!!profileError && <Note warning alert>{profileError}</Note>}
            <Button
              title="Simpan perubahan"
              icon="check"
              disabled={!draft.trim()}
              busy={savingProfile}
              onPress={async () => {
                if (savingProfile) return;
                const cleanName = draft.trim();
                if (cleanName.length < 2) {
                  PE("Nama tampilan wajib diisi 2–35 karakter. Perbaiki nama lalu simpan kembali. (SYS-00)");
                  return;
                }
                setSavingProfile(true);
                PE("");
                try {
                  await AsyncStorage.setMany({
                    "nuvora.name": cleanName,
                    "nuvora.avatar": draftAvatar,
                  });
                  N(cleanName);
                  setAvatarId(draftAvatar);
                  close();
                } catch {
                  PE("Profil belum tersimpan. Periksa penyimpanan perangkat lalu coba lagi. (SYNC-01)");
                } finally {
                  setSavingProfile(false);
                }
              }}
            />
          </Sheet>
        )}
        {modal === "location" && (
          <Sheet title="Lokasi kerja" close={close}>
            <View
              style={{
                backgroundColor: t.tint,
                borderRadius: 11,
                padding: 20,
                alignItems: "flex-start",
                gap: 11,
              }}
            >
              <Icon name="map-pin" color={t.blue} size={27} />
              <T display size={22}>
                Kantor pusat
              </T>
              <T color={t.sub}>Jl. Senopati, Kebayoran Baru, Jakarta Selatan</T>
              <Badge tone="blue">Lokasi kantor demo</Badge>
            </View>
            <View style={between}>
              <T size={12} color={t.sub}>
                Koordinat kantor
              </T>
              <T bold size={12}>
                −6.22410, 106.80930
              </T>
            </View>
            <Note icon="crosshair">
              Lokasi diuji saat menyiapkan izin dan dicatat saat absen. Tidak
              ada pelacakan di latar belakang.
            </Note>
            <Button title="Mengerti" onPress={close} />
          </Sheet>
        )}
        {modal === "notifications" && (
          <Sheet title="Notifikasi" close={close}>
            <View style={{ ...row, gap: 9 }}>
              <T bold size={12}>
                Kotak masuk
              </T>
              <Badge tone={read ? "gray" : "blue"}>
                {read ? "Semua dibaca" : "1 belum dibaca"}
              </Badge>
            </View>
            <View
              style={{
                padding: 17,
                backgroundColor: t.tint,
                borderRadius: 10,
                gap: 8,
              }}
            >
              <Icon name="bell" color={t.blue} />
              <T bold>Selamat datang di Nuvora!</T>
              <T size={13} color={t.sub} style={{ lineHeight: 20 }}>
                Akun demo siap digunakan. Catat kehadiran pertamamu di Beranda.
              </T>
            </View>
            <Button
              title={read ? "Tutup" : "Tandai sudah dibaca"}
              onPress={async () => {
                if (read) close();
                else {
                  await AsyncStorage.setItem("nuvora.notifications", "read");
                  B(true);
                }
              }}
            />
          </Sheet>
        )}
        {modal === "privacy" && (
          <Sheet title="Privasi & penyimpanan" close={close}>
            {[
              [
                "camera",
                "Foto selama 90 hari",
                "Foto diperkecil sebelum disimpan terpisah dari catatan waktu. Foto kedaluwarsa tidak dapat ditampilkan lagi dan digantikan ikon pengguna.",
              ],
              [
                "database",
                "Database perangkat",
                "Demo menggunakan IndexedDB di browser dan SQLite di perangkat seluler. Foto lama dibersihkan saat aplikasi dibuka dan berkala selama aktif.",
              ],
              [
                "map-pin",
                "Lokasi atas izinmu",
                "Izin dapat disiapkan sejak awal. Titik lokasi baru disimpan saat kamu absen, tanpa pelacakan di latar belakang.",
              ],
              [
                "wifi-off",
                "Tetap bisa offline",
                "Sesudah kunjungan pertama, catatan dan foto dapat diakses tanpa jaringan. Jangan hapus data aplikasi agar riwayat lokal tetap tersimpan.",
              ],
            ].map(([i, h, b]) => (
              <View key={h} style={{ flexDirection: "row", gap: 12 }}>
                <Icon name={i as any} color={t.blue} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T bold>{h}</T>
                  <T color={t.sub} size={12} style={{ lineHeight: 19 }}>
                    {b}
                  </T>
                </View>
              </View>
            ))}
            <Button title="Mengerti" onPress={close} />
          </Sheet>
        )}
      </SafeAreaView>
    </C.Provider>
  );
}
export default function App() {
  const [fonts] = useFonts({
    ...Feather.font,
    DM: DMSans_400Regular,
    DMBold: DMSans_700Bold,
    SpaceBold: SpaceGrotesk_700Bold,
  });
  const [ready, R] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [checking, setChecking] = useState(true);
  const enterWorkspace = useCallback(() => R(true), []);
  const [preferred, setPreferred] = useState<"light" | "dark">("light");
  const dark = preferred === "dark";
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem("nuvora.theme")
      .then((v) => {
        if (active && (v === "light" || v === "dark")) setPreferred(v);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const toggle = () => {
    const next = dark ? "light" : "dark";
    setPreferred(next);
    AsyncStorage.setItem("nuvora.theme", next).catch(() => {});
  };
  useEffect(() => {
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", dark ? "#171b1a" : "#f5f7fc");
    }
  }, [dark]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await getSupabase().auth.getSession();
        if (data.session) {
          const p = await apiGet<Profile>("/api/v2/absensi/profil");
          await AsyncStorage.setItem("nuvora.name", p.nama);
          if (active) setProfile(p);
        }
      } catch {}
      if (active) setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (checking) {
    return (
      <SafeAreaProvider>
        <Theme.Provider value={false}>
          <View
            style={{
              flex: 1,
              backgroundColor: "#f5f7fc",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <T size={13} color="#5b6472">
              Memeriksa sesi…
            </T>
          </View>
        </Theme.Provider>
      </SafeAreaProvider>
    );
  }

  if (!profile) {
    return (
      <SafeAreaProvider>
        <Theme.Provider value={false}>
          <LoginGate
            onLogin={(p) => {
              AsyncStorage.setItem("nuvora.name", p.nama).catch(() => {});
              setProfile(p);
            }}
          />
        </Theme.Provider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <Theme.Provider value={dark}>
        <ToggleTheme.Provider value={toggle}>
          <Application
            introDone={ready}
            fontsReady={fonts}
            enter={enterWorkspace}
          />
        </ToggleTheme.Provider>
      </Theme.Provider>
    </SafeAreaProvider>
  );
}
