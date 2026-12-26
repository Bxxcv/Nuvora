import React from "react";
import { SvgXml } from "react-native-svg";
const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 490 214"><defs><pattern id="dot" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="#b79936" opacity=".5"/></pattern><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#c9a841" stroke-width="1" opacity=".45"/></pattern></defs><path d="M95 214Q78 110 181 44Q270-7 369 22Q462 36 490 106V214Z" fill="#ffe895"/><path d="M238 0H490V214H145Q230 141 238 0" fill="url(#grid)"/><path d="M0 214Q32 140 150 141L170 214Z" fill="url(#dot)"/><path d="M15 137C-7 100 72 73 95 95C120 119 72 133 72 106C75 77 123 50 170 63" stroke="#897632" stroke-width="1.75" stroke-dasharray="6 6" fill="none"/><g stroke="#172126" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M123 23l3 10 10 3-10 3-3 10-3-10-10-3 10-3z" fill="#fffcdf"/><path d="M430 31l-4 18-10-5 1 12 19-14-9 1z" fill="#2051ef"/><path d="M463 87l2.5 8 8 2.5-8 2.5-2.5 8-2.5-8-8-2.5 8-2.5z" fill="#fffbee"/><path d="M47 157l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="#1e46ec"/><g transform="rotate(-13 144 161)"><path d="M180 192C159 191 139 179 126 151L108 115Q102 103 114 96L123 94Q133 90 139 105L154 133Q172 154 195 144Z" fill="#2a56f4"/><path d="M126 120Q103 118 96 97Q91 85 98 81Q104 76 109 87L110 64Q110 55 118 56Q124 57 123 70L126 57Q128 47 135 51Q140 53 135 73L140 62Q146 54 151 60Q155 65 146 84Q154 75 160 82Q165 86 151 105Q142 117 126 120Z" fill="#2457f7"/><path d="M112 91Q117 83 122 88Q131 77 136 86Q148 83 146 94Q141 106 129 108Q119 108 112 98Z" fill="#fff5d3" stroke="none"/></g><path d="M86 64l-9-4m12-8-6-8m15 6-2-9" fill="none"/><path d="M158 213Q156 162 183 143L211 132 273 132Q310 144 331 204L313 216Z" fill="#fffbed"/><path d="M181 144l-18 20 20 15 12-23M279 138l25 9-6 29-19-13" fill="#fffbed"/><path d="M203 139l20 18 18-17 12 18 18-20" fill="#e3e7ff"/><path d="M207 143l27 45 21-46" fill="none" stroke="#133eaf" stroke-width="6"/><g transform="rotate(9 237 194)"><rect x="221" y="182" width="32" height="38" rx="4" fill="#ffe06a"/><rect x="228" y="179" width="11" height="6" rx="2" fill="#d8dfff"/><circle cx="237" cy="196" r="4" fill="#1948db" stroke="none"/><path d="M228 209q9-15 19 0z" fill="#1948db" stroke="none"/></g><path d="M159 98Q157 72 169 45L180 14Q183 5 190 10L219 35Q242 27 264 33L287 11Q294 5 297 16L308 67Q325 98 311 123Q300 148 251 151Q194 152 171 128Q160 117 159 98Z" fill="#2857ec"/><path d="M176 49l9-27 22 20q-19-1-31 7zM272 39l18-18 6 28z" fill="#dce5ff" stroke="none"/><path d="M194 81q8-5 14 0m43-4q8-5 14-1" fill="none" stroke-width="3"/><ellipse cx="206" cy="94" rx="8" ry="12" fill="#fffee8" stroke="none"/><ellipse cx="259" cy="90" rx="8" ry="12" fill="#fffee8" stroke="none"/><ellipse cx="208" cy="94" rx="3" ry="6" fill="#172126" stroke="none"/><ellipse cx="260" cy="90" rx="3" ry="6" fill="#172126" stroke="none"/><path d="M197 114Q209 98 230 109Q248 97 267 106Q290 120 278 138Q236 162 198 136Q187 125 197 114Z" fill="#fffbea" stroke="none"/><path d="M224 106q6-3 13-1l-5 7z" fill="#172126"/><path d="M231 113q-1 10-11 9m12-10q1 9 11 7" fill="none" stroke-width="2.5"/><path d="M214 127q13 7 27-2q-10 18-27 2z" fill="#172126" stroke-width="1.5"/><path d="M179 108l-29-4m31 13-26 4m135-16 30-8m-28 18 31 1" fill="none" stroke-width="2.5"/><g transform="rotate(-4 361 172)"><path d="M281 199l78-3 36 10-113 7-28-6q-3-5 4-6z" fill="#cbd6ff"/><path d="M278 204l112-5 32-79q2-7-5-8l-98-2q-7 0-9 7z" fill="#dde4ff"/><path d="M284 203l31-85q1-4 5-4l95 2" fill="none" stroke="#fff" stroke-width="2"/><g transform="translate(347 153) rotate(10)"><path d="M0 8q6-11 18-7q6 2 9 7q-11 13-26 4l-8 4 1-16z" fill="#1649ef" stroke="none"/><circle cx="19" cy="6" r="1.8" fill="#fff" stroke="none"/></g></g><path d="M75 213Q251 209 457 209" fill="none" stroke-width="3"/></g></svg>`;
export function Mascot({
  wave = false,
  light = false,
}: {
  wave?: boolean;
  light?: boolean;
}) {
  const clockArt =
    '<g transform="rotate(-13 61 72)"><circle cx="61" cy="72" r="19" fill="#1749df"/><circle cx="59" cy="69" r="19" fill="#fff9dc"/><path d="M59 53v3m-15 13h3m12 15v-3m15-12h-3" stroke-width="1.6"/><path d="M59 59v10l8 4" fill="none"/><circle cx="59" cy="69" r="1.5" fill="#1749df"/></g>';
  let drawing = art.replace(
    '<g transform="rotate(-13 144 161)">',
    clockArt + '<g transform="rotate(' + (wave ? "-23" : "-13") + ' 144 161)">',
  );
  if (light)
    drawing = drawing
      .replaceAll("#ffe895", "#cddffc")
      .replaceAll("#c9a841", "#87a7d3")
      .replaceAll("#b79936", "#8da9d4")
      .replaceAll("#897632", "#7795bd");
  if (wave)
    drawing = drawing
      .replaceAll('ry="12"', 'ry="3"')
      .replaceAll('ry="6"', 'ry="2"');
  return (
    <SvgXml
      xml={drawing}
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMax meet"
    />
  );
}
const portrait = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="24" fill="#ffdb72"/><g stroke="#282a29" stroke-width="1.6" stroke-linejoin="round"><path d="M3 50q2-14 15-16h12q14 1 17 16" fill="#4665db"/><path d="M18 29l-1 7q8 9 14-1l-3-9" fill="#dba97c"/><path d="M13 17q0-11 14-10q14 1 11 16l-2 6q-7 11-15 4q-5-3-6-9q-7 0-6-5q0-4 4-2" fill="#edbc8f"/><path d="M12 20q-7-4-4-11q1-5 7-5q4-6 10-2q6-2 9 3q8 0 6 7q-2 4-8 3q-6 0-8-4q-1 7-8 6l-1 6z" fill="#282a29"/><path d="M23 21h1m8-1h1m-5 1-1 4 3 0m-7 3q4 3 8-1" fill="none" stroke-linecap="round"/><path d="M17 35l7 5 6-5m-7 5-3 8" fill="none"/></g></svg>`;
// Original, bundled vector portraits. Profiles keep only the stable preset ID.
const pen = "#293246";
const shape = (d: string, fill: string, stroke = pen, weight = 1.65) =>
  `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${weight}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line = (d: string, color = pen, weight = 1.55) =>
  shape(d, "none", color, weight);
const dot = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const spectacles = (round = false) =>
  round
    ? `<g fill="none" stroke="${pen}" stroke-width="1.8"><circle cx="33" cy="41" r="6.2"/><circle cx="51" cy="40" r="6"/></g>` +
      line("M39 40q3-3 6-1m-18 0-5-2m35 1 4-2")
    : shape("M25 36l15-1-1 8q-6 5-12 0zM44 35l14-1-1 8q-6 4-12 0z", "none") +
      line("M40 37q2-2 4-1m-18 1-5-2");
const collar =
  shape("M33 57l10 8-7 5-8-10zM43 65l8-9 5 5-8 9z", "#f8f4e9") +
  line("M43 65v17", "#596476", 1.1);
function drawPortrait(o: {
  bg: string;
  skin: string;
  shade: string;
  hair: string;
  shirt: string;
  fringe: string;
  back?: string;
  details?: string;
  outfit?: string;
  smile?: boolean;
  lashes?: boolean;
}) {
  const { bg, skin, shade, hair, shirt } = o;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="${bg}"/>` +
    (o.back || "") +
    shape("M3 84q2-17 15-22l15-5h17l15 5q12 5 15 22z", shirt) +
    shape("M34 50l-1 9q4 9 11 9 6-2 8-9l-4-3-1-8z", skin) +
    shape("M34 52q4 8 14 8l1-5-3-6z", shade, "none") +
    (o.outfit ||
      line("M31 60q11 17 23-1M17 70l3 11m43-14-3 13", "#35485c", 1.4)) +
    shape("M27 33q-8-7-9 1-1 7 9 10l4-4z", skin) +
    line("M22 35q3-1 4 4", shade, 1.8) +
    shape(
      "M26 27q1-16 18-16 17 1 16 19l-1 12q-1 10-12 14-10 3-18-7-5-7-3-22z",
      skin,
    ) +
    shape("M27 30q-2 13 7 21 5 4 11 5-12 3-18-9-3-8 0-17z", shade, "none") +
    line("M29 35q4-3 8-1m10-1q4-2 8 0", hair, 1.9) +
    (o.smile
      ? line("M30 41q3-4 6-1m12-1q3-4 6-1")
      : dot(34, 40.5, 1.75, pen) +
        dot(51, 39.5, 1.75, pen) +
        dot(34.5, 40, 0.5, "#fff") +
        dot(51.5, 39, 0.5, "#fff")) +
    (o.lashes ? line("M31 40l-1.5-1.5m21 0 1.6-2", pen, 1) : "") +
    line("M42 40l-1.4 5.4q1.4 1.4 4 .1", shade, 1.8) +
    line("M38 49q5 4 11-1", pen, 1.5) +
    o.fringe +
    (o.details || "") +
    `</svg>`
  );
}
const entries = [
  { id: "arya", name: "Arya", xml: portrait },
  {
    id: "raka",
    name: "Raka",
    xml: drawPortrait({
      bg: "#d1e8df",
      skin: "#e7b18b",
      shade: "#c98d70",
      shirt: "#698d80",
      hair: "#29323d",
      outfit: collar,
      fringe:
        shape(
          "M23 36q-4-5-3-14 1-15 16-17 13-3 23 4l4-2q0 12-12 15-7 3-15 1-2 6-8 9l-1 7z",
          "#2e3844",
        ) + line("M26 20q5-11 17-11m-9 10q9 1 19-6", "#66717b", 1.2),
      details: spectacles(),
    }),
  },
  {
    id: "bima",
    name: "Bima",
    xml: drawPortrait({
      bg: "#dce8f7",
      skin: "#a66f50",
      shade: "#89583f",
      shirt: "#e4b56c",
      hair: "#343033",
      smile: true,
      fringe:
        shape(
          "M23 35q-7-1-6-9-5-5 1-11-1-7 7-7 3-7 10-4 6-6 12-1 8-3 11 4 9 0 8 9 4 7-5 11-4 1-7-3-6 4-10 0-5 4-11 0 1 7-6 8l-1 5z",
          "#383135",
        ) + line("M24 18q-3-5 3-7m10 2q0-5 5-4m8 10q5 1 6-3", "#695455", 1.4),
      outfit:
        shape("M28 60l6-3 9 8 8-8 5 4-4 8-9-4-9 5z", "#f6dfaf") +
        line("M43 66v14m15-8h7", "#695345", 1.2),
    }),
  },
  {
    id: "dimas",
    name: "Dimas",
    xml: drawPortrait({
      bg: "#d9e2f6",
      skin: "#e4ae87",
      shade: "#c78a6b",
      shirt: "#6281aa",
      hair: "#342f34",
      fringe:
        shape(
          "M24 33q-10-14-2-24Q30 0 45 4q13 2 16 18l-1 4-5-1-3-5q-11 8-23 9l-3 7z",
          "#36343c",
        ) +
        shape("M19 22Q16 7 30 3q17-5 27 8l3 8z", "#435e87") +
        shape("M18 20q21-2 40-7l4 10q-24 6-42 7z", "#7795bc") +
        line("M24 22l1 5m6-7 1.5 6m5-8 2 6m5-8 2 6m5-8 2 5", "#415f84", 1.2),
      outfit:
        shape(
          "M28 59q10 4 14 8 7-1 12-9l6 5q-3 11-17 13-16-2-22-12z",
          "#a2b9d2",
        ) + line("M36 70l-2 10m13-9 2 8", "#edf2f6", 2),
    }),
  },
  {
    id: "surya",
    name: "Surya",
    xml: drawPortrait({
      bg: "#e9d9cb",
      skin: "#c58b69",
      shade: "#a96e53",
      shirt: "#576a77",
      hair: "#413439",
      outfit: collar,
      fringe:
        shape(
          "M25 37q-6-5-5-15Q19 8 33 8q4-8 9-3 9-7 13 0l6-2q7 7-1 15-7 6-19 4l-7-3q0 8-7 12z",
          "#3d3436",
        ) + line("M34 14q10 4 20-6", "#78605e", 1.4),
      details:
        shape(
          "M27 39q3 7 8 9 3-5 9-3 6-2 10 1l5-7q0 14-11 18-12 4-19-10z",
          "#58423d",
        ) + line("M39 50q5 2 10-2", "#ffe0bc", 1.65),
    }),
  },
  {
    id: "kirana",
    name: "Kirana",
    xml: drawPortrait({
      bg: "#e6dff2",
      skin: "#e9b995",
      shade: "#c99173",
      shirt: "#937aab",
      hair: "#593d3e",
      lashes: true,
      back:
        shape(
          "M40 7Q19 6 19 29q0 12-6 22-6 14 9 18 8 4 20-1 15 6 25-1 9-6 0-19-4-9-4-21Q61 8 46 7z",
          "#684847",
        ) + line("M24 37q1 13-5 21m41-16q-1 13 5 18", "#946a61", 1.5),
      fringe:
        shape(
          "M24 40q-6-10-3-21Q26 3 43 7q13-3 19 13l1 12-5-2q-1-10-9-16-1 9-13 13l-8 7-1 8z",
          "#684847",
        ) + line("M27 23q5-9 14-11", "#9d7061", 1.5),
      details: dot(25, 44, 2.3, "#f9d784"),
      outfit: shape(
        "M33 58q5 5 11 7 4-1 8-7l5 3-4 10-9-6-8 6-8-10z",
        "#faf1e6",
      ),
    }),
  },
  {
    id: "alya",
    name: "Alya",
    xml: drawPortrait({
      bg: "#d4e6e4",
      skin: "#cd9673",
      shade: "#ae755a",
      shirt: "#759b94",
      hair: "#3f3540",
      back: shape(
        "M17 59q4-13 3-28Q18 8 38 6q18-4 25 15 3 11 1 24 0 13 7 27l-15-2-15 5-23-9z",
        "#567d95",
      ),
      fringe:
        shape(
          "M43 7Q62 7 63 28q0 14-6 23-2 7 5 15L46 76 18 64l2-9q6-13 2-24C18 16 29 6 43 7z M27 30q6-3 14-12 6 5 14 8l3 8-1 10q-3 9-12 12-9 2-14-6-7-9-4-20z",
          "#6c95ab",
        ) +
        line(
          "M25 19q5-10 17-10m-18 45q7 7 22 11m-17-7 14 12m13-18q-7 5-11 6",
          "#45677f",
          1.5,
        ),
      details: dot(51, 64, 2.1, "#f0cc8f"),
    }),
  },
  {
    id: "sari",
    name: "Sari",
    xml: drawPortrait({
      bg: "#ecddcf",
      skin: "#d59f7b",
      shade: "#b17e62",
      shirt: "#7c9480",
      hair: "#423335",
      smile: true,
      lashes: true,
      back: shape(
        "M43 6Q21 3 19 27l-2 23q2 5 14 6l11 2q15 2 24-5l-2-25Q61 7 43 6z",
        "#47383b",
      ),
      fringe:
        shape(
          "M22 43q-6-13 0-25Q29 3 44 7q17 0 19 19l-2 13-4-5-1-10-3 4-5-9-1 8-7-6-2 7-4-5-7 5-1 15z",
          "#47383b",
        ) + line("M27 20q4-7 11-9m6 1q6 2 10 8", "#806365", 1.25),
      details: shape("M24 42q-1 4 1 6 3 0 3-4", "none", "#cfab60", 2.2),
      outfit: line("M31 60q10 16 24 0m-32 9 2 10m35-10-2 11", "#485f54", 1.35),
    }),
  },
  {
    id: "mira",
    name: "Mira",
    xml: drawPortrait({
      bg: "#e5dfef",
      skin: "#ad765b",
      shade: "#8e5e49",
      shirt: "#a3728d",
      hair: "#39313c",
      lashes: true,
      back:
        shape("M22 53q-8-13-4-28 2-13 15-15 19-8 29 11 4 17-7 30z", "#413542") +
        shape("M23 18Q15 11 21 4q7-8 16-2 7 4 4 12z", "#413542") +
        line("M23 7q2-5 7-5m-8 13 13-4", "#9e8195", 1.4),
      fringe:
        shape(
          "M24 38Q15 17 31 11q16-11 26 2 7 7 5 18l-4-1q-5-7-7-16-5 12-22 15l-1 11z",
          "#413542",
        ) + line("M26 24q13-2 19-13", "#796374", 1.35),
      details: spectacles(true) + dot(25, 44, 1.9, "#f5d39f"),
      outfit: shape("M28 60l5-3 12 9 7-9 5 3-9 13-4-6-8 6z", "#efdce7"),
    }),
  },
  {
    id: "nadya",
    name: "Nadya",
    xml: drawPortrait({
      bg: "#d6e5f3",
      skin: "#f0c5a5",
      shade: "#ce9a81",
      shirt: "#6384aa",
      hair: "#593e38",
      back:
        shape(
          "M32 12q-23-8-21 13 0 9-4 16 0 11 10 15 11-6 8-17-2-8 6-15z",
          "#68483e",
        ) + line("M18 21q-4 5-2 12m3 7q3 9-1 13", "#99705b", 1.4),
      fringe:
        shape(
          "M25 39q-9-11-3-22Q31 4 44 8q16-2 20 17l-2 9-5-6q-6-3-10-12-4 9-18 14l-2 12z",
          "#68483e",
        ) + shape("M22 23q3-14 17-16 11-2 18 5-22-8-33 15z", "#e7c289"),
      details: dot(25, 45, 2.1, "#bb8e51"),
      outfit:
        shape("M25 62l7-3q11 12 22-1l7 4-7 18H32z", "#dce9f2") +
        line("M24 62l6-3 4 21m26-18-5-4-5 22", "#365778", 2),
    }),
  },
] as const;
export type AvatarId = (typeof entries)[number]["id"];
export const avatarChoices = entries.map(({ id }) => ({ id }));
export const isAvatarId = (value: string | null): value is AvatarId =>
  entries.some((e) => e.id === value);
export const Avatar = React.memo(function Avatar({
  size = 36,
  id = "arya",
}: {
  size?: number;
  id?: AvatarId;
}) {
  const chosen = entries.find((e) => e.id === id) ?? entries[0];
  return (
    <SvgXml
      xml={chosen.xml}
      width={size}
      height={size}
      accessibilityLabel={`Ikon profil ${entries.indexOf(chosen) + 1}`}
    />
  );
});
export function Rays() {
  return (
    <SvgXml
      width={26}
      height={28}
      xml={
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><path d="m5 15 3-9m5 12 8-10m-4 17 10-5" fill="none" stroke="#3158ed" stroke-width="3.2" stroke-linecap="round"/></svg>'
      }
    />
  );
}
