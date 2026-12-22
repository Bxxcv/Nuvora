import React, { useState } from "react";
import { View } from "react-native";
import { T, Tap, Sheet, Icon, row, between, useTheme, blue } from "./UI";
import { dateText, keyDay, week, shiftDay, isWorkday } from "../lib/model";

export type DateRange = { from: string; to: string };
export function rangeLabel({ from, to }: DateRange) {
  const short = (day: string) =>
    dateText(day, { day: "numeric", month: "short", year: "numeric" });
  if (from === to) return short(from);
  if (from.endsWith("-01") && to === shiftDay(moveMonth(from, 1), -1))
    return dateText(from, { month: "long", year: "numeric" });
  const sameYear = from.slice(0, 4) === to.slice(0, 4),
    sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${dateText(from, { day: "numeric", month: sameMonth ? undefined : "short", year: sameYear ? undefined : "numeric" })} – ${short(to)}`;
}
export function moveMonth(day: string, amount: number) {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + amount, 1, 12))
    .toISOString()
    .slice(0, 10);
}
export function MonthGrid({
  month,
  selected,
  pick,
  end,
  minDay,
}: {
  month: string;
  selected: string;
  pick: (d: string) => void;
  end?: string;
  minDay?: string;
}) {
  const t = useTheme(),
    start = month.slice(0, 7) + "-01",
    first = week(start)[0],
    last = shiftDay(moveMonth(start, 1), -1),
    today = keyDay();
  const cells =
    Math.round((Date.parse(last) - Date.parse(first)) / 86400000) + 1;
  return (
    <View style={{ gap: 5 }}>
      <View style={row}>
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => (
          <View
            key={d}
            style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}
          >
            <T bold size={11} color={t.sub}>
              {d}
            </T>
          </View>
        ))}
      </View>
      {Array.from({ length: Math.ceil(cells / 7) }, (_, r) => (
        <View key={r} style={{ ...row, gap: 3 }}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = shiftDay(first, r * 7 + i),
              active = d === selected || d === end,
              within = !!end && d > selected && d < end,
              inMonth = d.slice(0, 7) === month.slice(0, 7);
            return inMonth ? (
              <Tap
                key={d}
                label={"Pilih " + dateText(d)}
                disabled={!!minDay && d < minDay}
                onPress={() => pick(d)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: !active && d === today ? t.blue : "transparent",
                  backgroundColor: active
                    ? blue
                    : within
                      ? t.tint
                      : !isWorkday(d)
                        ? t.soft
                        : "transparent",
                }}
              >
                <T
                  bold={active || d === today}
                  size={13}
                  color={active ? "white" : t.ink}
                >
                  {Number(d.slice(-2))}
                </T>
              </Tap>
            ) : (
              <View key={d} style={{ flex: 1 }} />
            );
          })}
        </View>
      ))}
    </View>
  );
}
export default function ScheduleFilter({
  value,
  close,
  apply,
  range,
  onRange,
}: {
  value: string;
  close: () => void;
  apply?: (value: string, monthly: boolean) => void;
  range?: DateRange | null;
  onRange: (range: DateRange) => void;
}) {
  const t = useTheme(),
    [period, P] = useState(value.slice(0, 7) + "-01"),
    [months, M] = useState(false),
    [rangeMode, setRangeMode] = useState(!apply),
    [from, setFrom] = useState(range?.from ?? ""),
    [to, setTo] = useState(range?.to ?? ""),
    [choosingEnd, setChoosingEnd] = useState(false);
  const pick = (day: string) => {
    if (!rangeMode) {
      apply?.(day, false);
      return;
    }
    if (!choosingEnd || !from) {
      setFrom(day);
      setTo("");
      setChoosingEnd(true);
      return;
    }
    if (day >= from) onRange({ from, to: day });
  };
  const year = Number(period.slice(0, 4));
  const move = (n: number) => P(moveMonth(period, n * (months ? 12 : 1)));
  return (
    <Sheet
      title={rangeMode ? "Rentang tanggal" : "Filter jadwal"}
      eyebrow={rangeMode ? "RIWAYAT ABSENSI" : "KALENDER KERJA"}
      close={close}
    >
      {apply && (
        <View
          style={{
            ...row,
            gap: 4,
            padding: 4,
            borderRadius: 9,
            backgroundColor: t.soft,
          }}
        >
          {["Jadwal", "Rentang absensi"].map((label, i) => (
            <Tap
              key={label}
              onPress={() => setRangeMode(i === 1)}
              style={{
                flex: 1,
                alignItems: "center",
                padding: 8,
                borderRadius: 6,
                backgroundColor:
                  rangeMode === (i === 1) ? t.surface : "transparent",
              }}
            >
              <T
                size={12}
                bold
                color={rangeMode === (i === 1) ? t.blue : t.sub}
              >
                {label}
              </T>
            </Tap>
          ))}
        </View>
      )}
      {rangeMode && (
        <View style={{ ...row, gap: 8 }}>
          {[false, true].map((end) => {
            const val = end ? to : from,
              active = end === choosingEnd;
            return (
              <Tap
                key={String(end)}
                label={end ? "Pilih tanggal akhir" : "Pilih tanggal awal"}
                disabled={end && !from}
                onPress={() => {
                  setChoosingEnd(end);
                  P((val || from || period).slice(0, 7) + "-01");
                  M(false);
                }}
                style={{
                  flex: 1,
                  gap: 4,
                  borderWidth: 1,
                  borderColor: active ? t.blue : t.line,
                  backgroundColor: active ? t.tint : t.soft,
                  borderRadius: 8,
                  padding: 10,
                }}
              >
                <T bold size={10} color={active ? t.blue : t.sub}>
                  {end ? "SAMPAI" : "DARI"}
                </T>
                <T bold size={12}>
                  {val
                    ? dateText(val, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "Pilih tanggal"}
                </T>
              </Tap>
            );
          })}
        </View>
      )}
      <View style={{ ...between, gap: 10 }}>
        <Tap
          label={months ? "Tahun sebelumnya" : "Bulan sebelumnya"}
          onPress={() => move(-1)}
          style={{ padding: 9, borderRadius: 8, backgroundColor: t.soft }}
        >
          <Icon name="chevron-left" color={t.ink} />
        </Tap>
        <Tap
          label="Pilih bulan dan tahun"
          onPress={() => M(!months)}
          style={{ ...row, gap: 6, padding: 7 }}
        >
          <T bold size={16}>
            {months
              ? year
              : dateText(period, { month: "long", year: "numeric" })}
          </T>
          <Icon
            name={months ? "chevron-up" : "chevron-down"}
            size={15}
            color={t.sub}
          />
        </Tap>
        <Tap
          label={months ? "Tahun berikutnya" : "Bulan berikutnya"}
          onPress={() => move(1)}
          style={{ padding: 9, borderRadius: 8, backgroundColor: t.soft }}
        >
          <Icon name="chevron-right" color={t.ink} />
        </Tap>
      </View>
      {months ? (
        <View style={{ gap: 7 }}>
          {Array.from({ length: 4 }, (_, r) => (
            <View key={r} style={{ ...row, gap: 7 }}>
              {Array.from({ length: 3 }, (_, i) => {
                const d =
                  year + "-" + String(r * 3 + i + 1).padStart(2, "0") + "-01";
                return (
                  <Tap
                    key={d}
                    label={dateText(d, { month: "long", year: "numeric" })}
                    onPress={() => {
                      P(d);
                      M(false);
                    }}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      paddingVertical: 12,
                      borderRadius: 8,
                      backgroundColor: d === period ? t.tint : t.soft,
                    }}
                  >
                    <T
                      bold={d === period}
                      color={d === period ? t.blue : t.ink}
                    >
                      {dateText(d, { month: "short" })}
                    </T>
                  </Tap>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <>
          <MonthGrid
            month={period}
            selected={rangeMode ? from : value}
            end={rangeMode ? to : undefined}
            minDay={rangeMode && choosingEnd ? from : undefined}
            pick={pick}
          />
          <Tap
            label={
              rangeMode
                ? "Tampilkan absensi sebulan"
                : "Tampilkan jadwal sebulan"
            }
            onPress={() =>
              rangeMode
                ? onRange({
                    from: period,
                    to: shiftDay(moveMonth(period, 1), -1),
                  })
                : apply?.(
                    value.startsWith(period.slice(0, 7)) ? value : period,
                    true,
                  )
            }
            style={{
              ...row,
              gap: 8,
              justifyContent: "center",
              padding: 13,
              borderRadius: 8,
              backgroundColor: t.tint,
            }}
          >
            <Icon name="calendar" color={t.blue} size={16} />
            <T bold color={t.blue} size={13}>
              {rangeMode
                ? "Tampilkan absensi sebulan"
                : "Tampilkan jadwal sebulan"}
            </T>
          </Tap>
        </>
      )}
    </Sheet>
  );
}
