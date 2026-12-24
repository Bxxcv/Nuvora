import React, { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { historyPage, type HistoryPage } from "../lib/history";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import {
  View,
  useWindowDimensions,
  FlatList,
  RefreshControl,
  TextInput,
} from "react-native";
import {
  BlockTitle,
  T,
  Icon,
  Tap,
  Card,
  Badge,
  useTheme,
  row,
  between,
  blue,
  ink,
  Note,
} from "../components/UI";
import { Rays } from "../components/Art";
import { LoadingSkeleton } from "../components/LoadingSkeleton";
import { Image } from "expo-image";
import ScheduleFilter, {
  MonthGrid,
  moveMonth,
  rangeLabel,
  type DateRange,
} from "../components/ScheduleFilter";
import {
  Workday,
  dateText,
  clock,
  keyDay,
  week,
  shiftDay,
  isWorkday,
  status,
  statusLabel,
  lateMinutes,
} from "../lib/model";
const detailReveal = FadeIn.duration(170);
export type Page = "Beranda" | "Riwayat" | "Jadwal";
export type Props = {
  page: Page;
  name: string;
  days: Workday[];
  online: boolean;
  checkingConnection: boolean;
  go: (p: Page, range?: DateRange) => void;
  requestedRange?: DateRange;
  open: (s: string) => void;
  detail: (d: Workday) => void;
  refresh: () => Promise<void>;
};
const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
function LiveTime() {
  const [at, S] = useState(Date.now());
  const { width } = useWindowDimensions();
  const t = useTheme(),
    focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    const n = setInterval(() => S(Date.now()), 1000);
    return () => clearInterval(n);
  }, [focused]);
  return (
    <View style={{ ...row, alignItems: "baseline", gap: 7 }}>
      <T
        display
        size={width < 390 ? 26 : width < 600 ? 30 : 38}
        style={{
          letterSpacing: -1.8,
          fontVariant: ["tabular-nums"],
          lineHeight: 47,
        }}
      >
        {clock(at, true)}
      </T>
      <T bold size={11} color={t.sub}>
        WIB
      </T>
    </View>
  );
}
function Hero({ name, small }: { name: string; small: boolean }) {
  const t = useTheme();
  const [wave, W] = useState(false),
    [imagePending, setImagePending] = useState(true);
  const { width } = useWindowDimensions();
  const height = small ? Math.max(122, Math.min(177, (width - 38) * 0.4)) : 208;
  const bannerColor = wave ? "#d7e6ef" : "#d8e5f5";
  const sketchInk = "#26364a";
  return (
    <Animated.View
      entering={FadeInDown.duration(350)}
      style={{
        height,
        backgroundColor: bannerColor,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: t.dark ? "#526d90" : "#c1d1e6",
        boxShadow: "0px 3px 12px rgba(26,49,80,0.05)",
        overflow: "hidden",
        justifyContent: "center",
      }}
    >
      <Image
        source={
          wave
            ? require("../assets/images/1796319589580_rotyxkz1u-welcome.jpg")
            : require("../assets/images/1796319589415_n7gqeeqpb-welcome.jpg")
        }
        accessibilityLabel={
          wave ? "Nubi memberi jempol" : "Nubi melambaikan tangan"
        }
        onLoadStart={() => setImagePending(true)}
        onLoadEnd={() => setImagePending(false)}
        contentFit="cover"
        contentPosition="right center"
        transition={260}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
        }}
      />
      <Tap
        label="Sapa Nubi, maskot Nuvora"
        onPress={() => W((shown) => !shown)}
        style={{
          position: "absolute",
          right: 0,
          top: 0,
          bottom: 0,
          width: height * 1.285,
          alignItems: "center",
          overflow: "visible",
        }}
      >
        {imagePending && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 8,
              right: 8,
              top: 8,
              bottom: 8,
            }}
          >
            <LoadingSkeleton kind="image" label="Memuat ilustrasi Nubi" />
          </View>
        )}
        {wave && !imagePending && (
          <Animated.View
            entering={detailReveal}
            pointerEvents="none"
            accessibilityLiveRegion="polite"
            style={{
              position: "absolute",
              top: small ? 4 : 6,
              maxWidth: "94%",
              backgroundColor: "#e8f0f7",
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderWidth: 1,
              borderColor: "#a2b5cb",
              borderRadius: 8,
            }}
          >
            <T
              bold
              size={small ? 10 : 12}
              color={sketchInk}
              style={{ textAlign: "center" }}
            >
              Semangat, {name}!
            </T>
          </Animated.View>
        )}
      </Tap>
      <View
        pointerEvents="none"
        style={{
          paddingLeft: small ? 16 : 34,
          maxWidth: small ? "49%" : "60%",
          paddingBottom: small ? 4 : 8,
          alignItems: "flex-start",
          gap: 6,
        }}
      >
        <View
          style={{
            ...row,
            gap: 7,
            marginBottom: small ? 1 : 4,
          }}
        >
          <Icon name="sun" size={14} color="#48688f" />
          <T bold color="#48688f" size={10} style={{ letterSpacing: 1.65 }}>
            {isWorkday(keyDay()) ? "HARI KERJA" : "AKHIR PEKAN"}
          </T>
        </View>
        <View style={{ ...row, gap: 8 }}>
          <T
            display
            size={small ? (width < 360 ? 25 : 29) : 46}
            lines={2}
            color={sketchInk}
            style={{ letterSpacing: -2, flexShrink: 1 }}
          >
            Halo, {name.split(" ")[0]}!
          </T>
        </View>
        <T
          size={small ? 12 : 14}
          color="#405575"
          style={{ lineHeight: small ? 18 : 21 }}
        >
          {isWorkday(keyDay())
            ? "Selamat bekerja hari ini."
            : "Selamat menikmati akhir pekan."}
        </T>
      </View>
    </Animated.View>
  );
}
function CheckCard({
  today,
  open,
  small,
}: {
  today?: Workday;
  open: (s: string) => void;
  small: boolean;
}) {
  const t = useTheme();
  const done = !!today?.end;
  return (
    <Card
      style={{
        flex: small ? undefined : 1.25,
        padding: small ? 18 : 22,
        gap: 17,
      }}
    >
      <View style={between}>
        <BlockTitle icon="camera" title="Absensi hari ini" small={small} />
        <Badge tone={done ? "green" : today?.start ? "blue" : "gray"}>
          {done ? "Selesai" : today?.start ? "Sudah masuk" : "Belum absen"}
        </Badge>
      </View>
      <View style={{ ...row, gap: small ? 14 : 24 }}>
        <View style={{ flex: 1 }}>
          <T size={12} color={t.sub}>
            Waktu sekarang
          </T>
          <LiveTime />
        </View>
        <View style={{ width: 1, height: 39, backgroundColor: t.line }} />
        <View style={{ gap: 4, flex: 0.86 }}>
          <View style={{ ...row, gap: 6 }}>
            <Icon name="briefcase" size={14} color={t.sub} />
            <T bold size={12}>
              Shift reguler
            </T>
          </View>
          <T size={12} color={t.sub}>
            08:00 – 17:00 WIB
          </T>
          {today && lateMinutes(today) > 0 && (
            <T bold size={11} color={t.dark ? "#ffda86" : "#8a5c12"}>
              {statusLabel(today)}
            </T>
          )}
        </View>
      </View>
      <Tap
        onPress={() => open("location")}
        style={{
          ...between,
          backgroundColor: t.soft,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: t.line,
          paddingVertical: 10,
          paddingHorizontal: 12,
        }}
      >
        <View style={{ ...row, gap: 10 }}>
          <Icon name="map-pin" color={t.sub} size={16} />
          <T size={12} bold>
            Kantor pusat{" "}
            <T color={t.sub} size={12}>
              {" "}
              · Jakarta Selatan
            </T>
          </T>
        </View>
        <Icon name="chevron-right" size={15} color={t.sub} />
      </Tap>
      <Tap
        onPress={() => open(done ? "today" : "attendance")}
        style={{
          ...between,
          backgroundColor: blue,
          borderRadius: 8,
          borderColor: blue,
          borderWidth: 1,
          height: 45,
          paddingHorizontal: 15,
        }}
      >
        <View style={{ ...row, gap: 9 }}>
          <Icon
            name={done ? "check-circle" : "camera"}
            color="white"
            size={18}
          />
          <T color="white" bold size={14}>
            {done
              ? "Lihat absensi hari ini"
              : today?.start
                ? "Absen pulang"
                : "Absen masuk"}
          </T>
        </View>
        <Icon name="arrow-right" size={18} color="white" />
      </Tap>
    </Card>
  );
}
function WeekCard({
  go,
  small,
  full = false,
}: {
  go: Props["go"];
  small: boolean;
  full?: boolean;
}) {
  const t = useTheme(),
    today = keyDay(),
    [select, S] = useState(today),
    [picker, showPicker] = useState(false),
    [monthly, setMonthly] = useState(false);
  const dates = week(select),
    work = isWorkday(select);
  const change = (n: number) =>
    S(monthly ? moveMonth(select, n) : shiftDay(select, n * 7));
  return (
    <Card
      style={{ flex: small ? undefined : 1, padding: small ? 18 : 22, gap: 15 }}
    >
      <View style={between}>
        <BlockTitle
          icon="calendar"
          title={full ? "Kalender kerja" : "Jadwal minggu ini"}
          small={small}
        />
        {full && (
          <Tap
            label="Filter jadwal berdasarkan tanggal atau bulan"
            onPress={() => showPicker(true)}
            style={{
              ...row,
              gap: 6,
              paddingVertical: 7,
              paddingHorizontal: 9,
              borderWidth: 1,
              borderColor: t.line,
              backgroundColor: t.soft,
              borderRadius: 7,
            }}
          >
            <Icon name="sliders" size={13} color={t.blue} />
            <T size={11} bold color={t.blue}>
              Filter
            </T>
          </Tap>
        )}
        {!full && (
          <Tap
            label="Buka jadwal lengkap"
            onPress={() => go("Jadwal")}
            style={{ backgroundColor: t.soft, borderRadius: 6, padding: 5 }}
          >
            <Icon name="arrow-up-right" color={t.ink} size={15} />
          </Tap>
        )}
      </View>
      <View style={between}>
        <T bold size={13}>
          {dateText(select, { month: "long", year: "numeric" })}
        </T>
        <View style={{ ...row, gap: 7 }}>
          <Tap
            label={monthly ? "Bulan sebelumnya" : "Minggu sebelumnya"}
            onPress={() => change(-1)}
            style={{ padding: 3 }}
          >
            <Icon name="chevron-left" size={15} color={t.sub} />
          </Tap>
          <Tap
            label={monthly ? "Bulan berikutnya" : "Minggu berikutnya"}
            onPress={() => change(1)}
            style={{ padding: 3 }}
          >
            <Icon name="chevron-right" size={15} color={t.sub} />
          </Tap>
        </View>
      </View>
      {monthly ? (
        <MonthGrid month={select} selected={select} pick={S} />
      ) : (
        <View style={{ ...row, gap: 6 }}>
          {dates.map((d, i) => {
            const on = select === d;
            return (
              <Tap
                key={d}
                label={dateText(d, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                onPress={() => S(d)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  paddingVertical: 7,
                  borderRadius: 7,
                  borderWidth: 1,
                  borderColor: on ? blue : t.line,
                  backgroundColor: on ? blue : t.soft,
                }}
              >
                <T size={10} color={on ? "#e4ecfa" : t.sub}>
                  {weekdays[i]}
                </T>
                <T
                  display
                  size={19}
                  color={on ? "white" : i > 4 ? t.sub : t.ink}
                >
                  {+d.slice(-2)}
                </T>
                <View
                  style={{
                    height: 3,
                    width: 3,
                    borderRadius: 2,
                    backgroundColor: on
                      ? "#dce8ff"
                      : i < 5
                        ? "#c2c6bd"
                        : "transparent",
                  }}
                />
              </Tap>
            );
          })}
        </View>
      )}
      {picker && (
        <ScheduleFilter
          value={select}
          onRange={(range) => {
            showPicker(false);
            go("Riwayat", range);
          }}
          close={() => showPicker(false)}
          apply={(d, m) => {
            S(d);
            setMonthly(m);
            showPicker(false);
          }}
        />
      )}
      <Animated.View
        key={select}
        entering={detailReveal}
        style={{
          ...between,
          backgroundColor: t.tint,
          borderRadius: 8,
          paddingHorizontal: 13,
          paddingVertical: 11,
          gap: 8,
        }}
      >
        <View style={{ ...row, gap: 10 }}>
          <Icon name={work ? "sun" : "coffee"} color={t.blue} size={23} />
          <View style={{ gap: 1 }}>
            <T bold size={13} color={t.blue}>
              {work ? "Shift reguler" : "Hari libur"}
            </T>
            <T size={11} color={t.dark ? "#c3d1ff" : "#536591"}>
              {work ? "08:00 – 17:00 WIB" : "Waktunya beristirahat"}
            </T>
          </View>
        </View>
        <T bold size={10} color={t.blue}>
          {select === today
            ? "Hari ini"
            : dateText(
                select,
                full
                  ? { day: "numeric", month: "short", year: "numeric" }
                  : { weekday: "long" },
              )}
        </T>
      </Animated.View>
      {full && (
        <Tap
          label="Kembali ke hari ini"
          onPress={() => {
            S(today);
            setMonthly(false);
          }}
          style={{ alignSelf: "center", padding: 6 }}
        >
          <T bold color={t.blue} size={12}>
            Kembali ke hari ini
          </T>
        </Tap>
      )}
    </Card>
  );
}
function TableHead({ compact }: { compact: boolean }) {
  const t = useTheme();
  return (
    <View
      style={{
        ...row,
        backgroundColor: t.soft,
        paddingHorizontal: compact ? 14 : 22,
        paddingVertical: 10,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: t.line,
      }}
    >
      {(compact
        ? [
            ["TANGGAL", 1.6],
            ["MASUK", 1],
            ["STATUS", 1.3],
          ]
        : [
            ["TANGGAL", 2.25],
            ["JAM MASUK", 1.08],
            ["JAM PULANG", 1.08],
            ["STATUS", 1.3],
            ["", 0.12],
          ]
      ).map(([s, f]) => (
        <T
          key={s}
          bold
          size={9}
          color={t.sub}
          style={{ flex: Number(f), letterSpacing: 1.1 }}
        >
          {s}
        </T>
      ))}
    </View>
  );
}
function TableRow({
  d,
  compact,
  detail,
}: {
  d: Workday;
  compact: boolean;
  detail: (d: Workday) => void;
}) {
  const t = useTheme(),
    st = status(d);
  return (
    <Tap
      onPress={() => detail(d)}
      label={"Detail absensi " + dateText(d.day)}
      style={{
        ...row,
        paddingHorizontal: compact ? 14 : 22,
        backgroundColor: t.surface,
        paddingVertical: 13,
        borderBottomColor: t.line,
        borderBottomWidth: 1,
      }}
    >
      <View style={{ ...row, flex: compact ? 1.6 : 2.25, gap: 10 }}>
        {!compact && (
          <View
            style={{
              width: 30,
              height: 32,
              borderColor: t.line,
              borderWidth: 1,
              borderRadius: 6,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.soft,
            }}
          >
            <Icon name="calendar" size={15} color={t.sub} />
          </View>
        )}
        <View>
          <T bold size={compact ? 12 : 13}>
            {dateText(d.day, {
              weekday: "long",
              day: "numeric",
              month: "short",
            })}
          </T>
          <T color={t.sub} size={10}>
            {d.day.slice(0, 4)}
          </T>
        </View>
      </View>
      <T size={13} style={{ flex: compact ? 1 : 1.08 }}>
        {d.start ? clock(d.start.at) : "—"}
        {!compact && (
          <T size={10} color={t.sub}>
            {" "}
            WIB
          </T>
        )}
      </T>
      {!compact && (
        <T size={13} style={{ flex: 1.08 }}>
          {d.end ? clock(d.end.at) : "—"}
          {d.end && (
            <T size={10} color={t.sub}>
              {" "}
              WIB
            </T>
          )}
        </T>
      )}
      <View style={{ flex: 1.3 }}>
        <Badge dot={!compact} tone={st === "Tepat waktu" ? "green" : "yellow"}>
          {statusLabel(d)}
        </Badge>
      </View>
      {!compact && (
        <View style={{ flex: 0.12 }}>
          <Icon name="chevron-right" color={t.sub} size={14} />
        </View>
      )}
    </Tap>
  );
}
export default function Workspace({
  page,
  name,
  days,
  online,
  checkingConnection,
  go,
  open,
  detail,
  refresh,
  requestedRange,
}: Props) {
  const { width } = useWindowDimensions(),
    small = width < 760,
    compact = width < 600,
    t = useTheme();
  const [refreshing, R] = useState(false),
    [filter, F] = useState("Semua"),
    [query, Q] = useState(""),
    [range, setRange] = useState<DateRange | null>(requestedRange ?? null),
    [rangeOpen, showRange] = useState(false);
  useEffect(() => {
    if (page === "Riwayat" && requestedRange) {
      setRange(requestedRange);
      Q("");
      F("Semua");
      showRange(false);
    }
  }, [page, requestedRange]);
  const today = keyDay(),
    td = days.find((x) => x.day === today);
  const pad = width > 1440 ? 48 : width > 1000 ? 52 : small ? 18 : 28;
  async function ref() {
    R(true);
    try {
      await refresh();
    } finally {
      R(false);
    }
  }
  const focused = useIsFocused(),
    criteria = JSON.stringify([filter, query, range?.from, range?.to]);
  const [nav, N] = useState<{ key: string; trail: string[] }>({
    key: "",
    trail: [],
  });
  const [chunk, H] = useState<HistoryPage & { key?: string }>({
      items: [],
      more: false,
    }),
    [fetching, B] = useState(false),
    [readError, E] = useState(false),
    [retry, U] = useState(0);
  const trail = nav.key === criteria ? nav.trail : [],
    before = trail[trail.length - 1],
    pageKey = JSON.stringify([criteria, before]),
    reading = fetching || chunk.key !== pageKey;
  useEffect(() => {
    if (page !== "Riwayat" || !focused) return;
    const controller = new AbortController();
    B(true);
    E(false);
    const timer = setTimeout(
      () => {
        historyPage({
          before,
          from: range?.from,
          to: range?.to,
          query,
          filter,
          signal: controller.signal,
        })
          .then((result) => {
            if (!controller.signal.aborted) H({ ...result, key: pageKey });
          })
          .catch(() => {
            if (!controller.signal.aborted) {
              H({ items: [], more: false, key: pageKey });
              E(true);
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) B(false);
          });
      },
      query ? 160 : 0,
    );
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    page,
    focused,
    pageKey,
    before,
    range?.from,
    range?.to,
    query,
    filter,
    days,
    retry,
  ]);
  const data =
    page === "Riwayat"
      ? reading
        ? []
        : chunk.items
      : page === "Beranda"
        ? days.slice(0, 3)
        : [];
  const listHeader = (
    <View style={{ gap: small ? 18 : 22 }}>
      <View
        style={{
          ...between,
          alignItems: "center",
          gap: 10,
        }}
      >
        <View style={{ gap: 4, flex: 1, minWidth: 0 }}>
          <View style={{ ...row, gap: 3 }}>
            <T
              display
              size={small ? 29 : 37}
              style={{ letterSpacing: -1.7, flexShrink: 1 }}
            >
              {page === "Riwayat"
                ? "Riwayat absensi"
                : page === "Jadwal"
                  ? "Jadwal kerja"
                  : "Beranda"}
            </T>
            {page === "Beranda" && (
              <View style={{ alignSelf: "flex-start", marginTop: 1 }}>
                <Rays />
              </View>
            )}
          </View>
          {small && page === "Beranda" && (
            <T size={11} color={t.sub}>
              {dateText(today, {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </T>
          )}
        </View>
        <View style={{ ...row, gap: 12, flexShrink: 0 }}>
          {checkingConnection && online ? (
            <LoadingSkeleton kind="status" label="Memeriksa koneksi" />
          ) : (
            <View
              accessibilityLiveRegion="polite"
              style={{
                ...row,
                gap: 6,
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderRadius: 20,
                backgroundColor: t.surface,
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 4,
                  backgroundColor: online ? "#318444" : "#ab761c",
                }}
              />
              <T bold size={11} color={t.sub}>
                {online ? "Online" : "Offline"}
              </T>
            </View>
          )}
          {!small && (
            <View
              style={{
                ...row,
                gap: 8,
                paddingLeft: 13,
                borderLeftWidth: 1,
                borderColor: t.line,
              }}
            >
              <Icon name="calendar" color={t.sub} size={15} />
              <T color={t.sub} size={12}>
                {dateText(today, {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </T>
            </View>
          )}
        </View>
      </View>
      {!online && (
        <Note warning icon="wifi-off">
          Kamu offline. Absensi tetap tersimpan di perangkat.
        </Note>
      )}
      {page === "Beranda" && (
        <>
          <Hero name={name} small={small} />
          <View
            style={{
              flexDirection: small ? "column" : "row",
              gap: small ? 18 : 20,
            }}
          >
            <CheckCard today={td} open={open} small={small} />
            <WeekCard go={go} small={small} />
          </View>
        </>
      )}
      {page === "Jadwal" && (
        <>
          <View style={{ flexDirection: small ? "column" : "row", gap: 20 }}>
            <WeekCard go={go} small={small} full />
            <Card
              style={{
                flex: small ? undefined : 0.7,
                padding: 24,
                gap: 18,
                backgroundColor: t.tint,
              }}
            >
              <T bold color={t.blue} size={10} style={{ letterSpacing: 1.3 }}>
                SHIFT REGULER
              </T>
              <T display size={28} color={t.ink}>
                Senin – Jumat
              </T>
              <View style={{ ...row, gap: 8 }}>
                <Icon name="clock" color={t.blue} />
                <T bold color={t.ink}>
                  08:00 – 17:00 WIB
                </T>
              </View>
              <View style={{ ...row, gap: 8 }}>
                <Icon name="coffee" color={t.blue} />
                <T color={t.ink}>Istirahat 12:00 – 13:00 WIB</T>
              </View>
            </Card>
          </View>
          <Card style={{ padding: 22, gap: 14 }}>
            <BlockTitle icon="map-pin" title="Tempat kerja" />
            <T bold>Kantor pusat · Jakarta Selatan</T>
            <T color={t.sub}>Jl. Senopati, Kebayoran Baru, Jakarta Selatan</T>
            <Tap onPress={() => open("location")}>
              <T bold color={t.blue}>
                Lihat detail lokasi →
              </T>
            </Tap>
          </Card>
        </>
      )}
      {page === "Riwayat" && (
        <View style={{ gap: 12 }}>
          <View
            style={{
              ...row,
              gap: 9,
              borderColor: t.edge,
              borderWidth: 1,
              backgroundColor: t.surface,
              paddingHorizontal: 12,
              borderRadius: 9,
            }}
          >
            <Icon name="search" color={t.sub} />
            <TextInput
              accessibilityLabel="Cari tanggal atau hari"
              value={query}
              onChangeText={Q}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={80}
              returnKeyType="search"
              placeholder="Cari tanggal atau hari…"
              placeholderTextColor={t.sub}
              style={{
                flex: 1,
                paddingVertical: 12,
                fontFamily: "DM",
                fontSize: 14,
                color: t.ink,
              }}
            />
            {!!query && (
              <Tap label="Hapus pencarian" onPress={() => Q("")}>
                <Icon name="x" color={t.sub} />
              </Tap>
            )}
          </View>
          <View style={{ ...between, flexWrap: "wrap", gap: 10 }}>
            <View style={{ ...row, gap: 7 }}>
              {["Semua", "Tepat waktu", "Terlambat"].map((x) => (
                <Tap
                  key={x}
                  accessibilityState={{ selected: x === filter }}
                  onPress={() => F(x)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderWidth: 1,
                    borderColor: x === filter ? blue : t.line,
                    borderRadius: 7,
                    backgroundColor: x === filter ? blue : t.surface,
                  }}
                >
                  <T size={12} bold color={x === filter ? "white" : t.sub}>
                    {x}
                  </T>
                </Tap>
              ))}
            </View>
            <View
              style={{
                ...row,
                gap: 2,
                borderRadius: 7,
                borderWidth: 1,
                borderColor: range ? t.blue : t.line,
                backgroundColor: range ? t.tint : t.surface,
              }}
            >
              <Tap
                label="Filter rentang tanggal"
                onPress={() => showRange(true)}
                style={{
                  ...row,
                  gap: 7,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                }}
              >
                <Icon
                  name="calendar"
                  size={15}
                  color={range ? t.blue : t.sub}
                />
                <T bold size={12} color={range ? t.blue : t.ink}>
                  {range ? rangeLabel(range) : "Rentang tanggal"}
                </T>
                <Icon name="chevron-down" size={13} color={t.sub} />
              </Tap>
              {range && (
                <Tap
                  label="Hapus rentang tanggal"
                  onPress={() => setRange(null)}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 8,
                    borderLeftWidth: 1,
                    borderColor: t.line,
                  }}
                >
                  <Icon name="x" size={14} color={t.sub} />
                </Tap>
              )}
            </View>
          </View>
        </View>
      )}
      {rangeOpen && (
        <ScheduleFilter
          value={range?.from ?? today}
          range={range}
          close={() => showRange(false)}
          onRange={(next) => {
            setRange(next);
            showRange(false);
          }}
        />
      )}
      {page !== "Jadwal" && (
        <View
          style={{
            borderTopLeftRadius: 13,
            borderTopRightRadius: 13,
            borderWidth: 1.2,
            borderBottomWidth: 0,
            borderColor: t.edge,
            backgroundColor: t.surface,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              ...between,
              paddingHorizontal: small ? 16 : 22,
              paddingVertical: 17,
            }}
          >
            <BlockTitle
              icon="clock"
              title={
                page === "Beranda" ? "Riwayat terbaru" : "Catatan kehadiran"
              }
              small={small}
            />
            {page === "Beranda" ? (
              <Tap
                label="Lihat semua absensi"
                onPress={() => go("Riwayat")}
                style={{ ...row, gap: 7, padding: 4 }}
              >
                <T bold size={12} color={t.blue}>
                  {compact ? "Lihat semua" : "Lihat semua absensi"}
                </T>
                <Icon name="arrow-right" size={15} color={t.blue} />
              </Tap>
            ) : (
              <T size={12} color={t.sub}>
                {reading ? "Memuat…" : `${data.length} hari`}
              </T>
            )}
          </View>
          <TableHead compact={compact} />
        </View>
      )}
    </View>
  );
  return (
    <FlatList
      key={page}
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={3}
      data={data}
      keyExtractor={(d) => d.day}
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{
        width: "100%",
        maxWidth: 1360,
        alignSelf: "center",
        paddingHorizontal: pad,
        paddingTop: small ? 22 : 27,
        paddingBottom: 24,
      }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={ref}
          tintColor={blue}
        />
      }
      ListHeaderComponent={listHeader}
      renderItem={({ item }) => (
        <Animated.View
          entering={detailReveal}
          style={{
            borderLeftWidth: 1.2,
            borderRightWidth: 1.2,
            borderColor: t.edge,
          }}
        >
          <TableRow d={item} compact={compact} detail={detail} />
        </Animated.View>
      )}
      ListEmptyComponent={
        reading && page === "Riwayat" ? (
          <LoadingSkeleton kind="history" label="Memuat riwayat absensi" />
        ) : readError && page === "Riwayat" ? (
          <Tap
            label="Coba muat riwayat lagi"
            onPress={() => U((n) => n + 1)}
            style={{
              padding: 22,
              alignItems: "center",
              backgroundColor: t.surface,
            }}
          >
            <T color={t.blue}>Gagal memuat riwayat · Coba lagi</T>
          </Tap>
        ) : page !== "Jadwal" ? (
          <View
            style={{
              backgroundColor: t.surface,
              padding: 30,
              alignItems: "center",
              gap: 8,
              borderWidth: 1,
              borderTopWidth: 0,
              borderColor: t.edge,
            }}
          >
            <Icon name="inbox" size={28} color={t.sub} />
            <T bold>Tidak ada catatan yang cocok</T>
            <T color={t.sub} size={12}>
              Coba kata kunci atau filter lain.
            </T>
            <Tap
              onPress={() => {
                Q("");
                F("Semua");
                setRange(null);
              }}
            >
              <T bold color={t.blue} size={12}>
                Reset filter
              </T>
            </Tap>
          </View>
        ) : null
      }
      ListFooterComponent={
        <View>
          {page === "Riwayat" &&
            !reading &&
            !readError &&
            (trail.length > 0 || chunk.more) && (
              <View
                style={{
                  ...between,
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderLeftWidth: 1.2,
                  borderRightWidth: 1.2,
                  borderColor: t.edge,
                  backgroundColor: t.surface,
                }}
              >
                <Tap
                  label="Halaman sebelumnya"
                  disabled={!trail.length}
                  onPress={() =>
                    N({ key: criteria, trail: trail.slice(0, -1) })
                  }
                  style={{ ...row, padding: 7, gap: 4 }}
                >
                  <Icon name="chevron-left" color={t.blue} size={14} />
                  <T bold size={12} color={t.blue}>
                    Kembali
                  </T>
                </Tap>
                <T color={t.sub} size={11}>
                  Halaman {trail.length + 1}
                </T>
                <Tap
                  label="Halaman berikutnya"
                  disabled={!chunk.more}
                  onPress={() =>
                    N({
                      key: criteria,
                      trail: [
                        ...trail,
                        chunk.items[chunk.items.length - 1].day,
                      ],
                    })
                  }
                  style={{ ...row, padding: 7, gap: 4 }}
                >
                  <T bold size={12} color={t.blue}>
                    Berikutnya
                  </T>
                  <Icon name="chevron-right" color={t.blue} size={14} />
                </Tap>
              </View>
            )}
          {page !== "Jadwal" && (
            <View
              style={{
                height: 9,
                borderColor: t.edge,
                borderWidth: 1.2,
                borderTopWidth: 0,
                backgroundColor: t.surface,
                borderBottomLeftRadius: 13,
                borderBottomRightRadius: 13,
                boxShadow: "0px 2px 5px rgba(24,44,70,0.04)",
              }}
            />
          )}
          <View style={{ ...between, marginTop: 22, gap: 8 }}>
            <View style={{ ...row, gap: 6 }}>
              <Icon name="shield" color={t.sub} size={12} />
              <T color={t.sub} size={10}>
                Ruang pribadi karyawan
              </T>
            </View>
            <Tap onPress={() => open("privacy")}>
              <T color={t.sub} size={10}>
                Privasi & penyimpanan ↗
              </T>
            </Tap>
          </View>
        </View>
      }
    />
  );
}
