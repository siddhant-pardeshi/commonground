"use client";
/**
 * The build report's pictures. Each module has one small scene that loops a
 * single idea from that module, and the hero has the pipeline they all share.
 *
 * The motion is SMIL inside each SVG, so every part of a scene keeps one clock
 * and stays in step. The report pauses them with `pauseAnimations()`, and for
 * reduced motion each scene renders its end state with no motion elements.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { ModuleId } from "@/lib/buildInfo";
import { Icon, type IconName } from "./icons";

/** One loop of a module scene, in seconds. */
const LOOP = 4;

const CREAM = "#f6efdf";
const GOLD = "#f2c14e";
const EMBER = "#f08a5a";
const INK = "#12241b";
const LINE = "#35513f";
const SOFT = "#1b3327";
const DIM = "#8fa99a";

const SceneMotion = createContext(false);
const useAnimate = () => useContext(SceneMotion);

/* ------------------------------------------------------------------ */
/* Small motion helpers                                                */
/* ------------------------------------------------------------------ */

interface CycleProps {
  attribute: string;
  values: string;
  /** Fractions of the loop from 0 to 1, one per value. Left out, the values are spread evenly. */
  times?: string;
  /** Seconds. A short value runs several times inside one loop. */
  dur?: number;
}

/** Animates one attribute of its parent through `values` until the scene is paused. */
function Cycle({ attribute, values, times, dur = LOOP }: CycleProps) {
  const animate = useAnimate();
  if (!animate) return null;
  return <animate attributeName={attribute} values={values} keyTimes={times} dur={`${dur}s`} repeatCount="indefinite" />;
}

/** Transforms its parent group, which is drawn around its own origin. */
function CycleTransform({ type, values, times }: { type: "scale" | "translate"; values: string; times: string }) {
  const animate = useAnimate();
  if (!animate) return null;
  return (
    <animateTransform attributeName="transform" type={type} values={values} keyTimes={times} dur={`${LOOP}s`} repeatCount="indefinite" calcMode="linear" />
  );
}

/** Hidden until `at` seconds into the loop, then visible until the loop restarts. */
function Appear({ at, children }: { at: number; children: ReactNode }) {
  const animate = useAnimate();
  if (!animate) return <>{children}</>;
  const start = Math.min(0.9, at / LOOP).toFixed(3);
  return (
    <g>
      <animate
        attributeName="opacity"
        values="0;0;1;1;0"
        keyTimes={`0;${start};${(Number(start) + 0.05).toFixed(3)};0.97;1`}
        dur={`${LOOP}s`}
        repeatCount="indefinite"
      />
      {children}
    </g>
  );
}

interface LabelProps {
  x?: number;
  y?: number;
  children: ReactNode;
  size?: number;
  color?: string;
  weight?: 400 | 600 | 700;
  anchor?: "start" | "middle" | "end";
  spacing?: number;
}

function Label({ x = 0, y = 0, children, size = 10, color = DIM, weight = 400, anchor = "middle", spacing }: LabelProps) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} fontWeight={weight} textAnchor={anchor} letterSpacing={spacing}>
      {children}
    </text>
  );
}

/** A small outlined tag. Its width follows the text, so keep the text short. */
function Pill({ x, y, text, color = GOLD, at }: { x: number; y: number; text: string; color?: string; at?: number }) {
  const width = text.length * 5.2 + 14;
  const pill = (
    <g>
      <rect x={x} y={y} width={width} height="20" rx="10" fill={INK} stroke={color} />
      <Label x={x + width / 2} y={y + 14} color={color} weight={600}>
        {text}
      </Label>
    </g>
  );
  return at === undefined ? pill : <Appear at={at}>{pill}</Appear>;
}

/* ------------------------------------------------------------------ */
/* SupplyCircle: pledges pile up until the best quote unlocks          */
/* ------------------------------------------------------------------ */

function SupplyScene() {
  return (
    <>
      <line x1="150" y1="22" x2="150" y2="112" stroke={DIM} strokeDasharray="3 4" />
      <Label x={150} y={129}>
        minimum order
      </Label>
      <Pill x={120} y={3} text="unlocked" at={1.5} />
      <rect x="14" y="30" width="160" height="16" rx="4" fill={GOLD}>
        <Cycle attribute="width" values="0;160;160;0" times="0;0.4;0.93;1" />
        <Cycle attribute="fill" values={`${LINE};${LINE};${GOLD};${GOLD};${LINE}`} times="0;0.36;0.42;0.92;1" />
      </rect>
      <Appear at={1.7}>
        <Label x={180} y={42} color={GOLD} weight={600} size={11} anchor="start">
          ₹35.88 / kg
        </Label>
      </Appear>
      <rect x="14" y="60" width="104" height="16" rx="4" fill={LINE}>
        <Cycle attribute="width" values="0;104;104;0" times="0;0.26;0.93;1" />
      </rect>
      <Appear at={1.2}>
        <Label x={124} y={72} anchor="start">
          not unlocked
        </Label>
      </Appear>
      <rect x="14" y="90" width="132" height="16" rx="4" fill={LINE}>
        <Cycle attribute="width" values="0;132;132;0" times="0;0.31;0.93;1" />
      </rect>
      <Appear at={1.3}>
        <Label x={152} y={102} anchor="start">
          not unlocked
        </Label>
      </Appear>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Parkability: a checklist fills in, and one answer stays "not sure"   */
/* ------------------------------------------------------------------ */

const TILES: { icon: IconName; label: string; known: boolean }[] = [
  { icon: "sun", label: "Shade", known: true },
  { icon: "bench", label: "Seating", known: true },
  { icon: "droplet", label: "Water", known: true },
  { icon: "route", label: "Surface", known: true },
  { icon: "stroller", label: "Step-free", known: true },
  { icon: "layers", label: "Width", known: true },
  { icon: "door", label: "Toilets", known: true },
  { icon: "info", label: "Not sure", known: false },
];

function PlacesScene() {
  return (
    <>
      {TILES.map((tile, i) => {
        const x = 8 + (i % 4) * 62;
        const y = 10 + Math.floor(i / 4) * 48;
        const lit = (0.12 + i * 0.08).toFixed(2);
        return (
          <g key={tile.label}>
            <rect x={x} y={y} width="56" height="40" rx="8" fill={SOFT} stroke={LINE} />
            <g style={{ color: DIM }}>
              <Icon name={tile.icon} size={16} x={x + 20} y={y + 7} />
              <Label x={x + 28} y={y + 33}>
                {tile.label}
              </Label>
            </g>
            {tile.known ? (
              <g>
                <rect x={x} y={y} width="56" height="40" rx="8" fill={GOLD} fillOpacity="0.1" stroke={GOLD} />
                <g style={{ color: CREAM }}>
                  <Icon name={tile.icon} size={16} x={x + 20} y={y + 7} />
                  <Label x={x + 28} y={y + 33} color={CREAM} weight={600}>
                    {tile.label}
                  </Label>
                </g>
                <Cycle attribute="opacity" values="0;0;1;1;0" times={`0;${lit};${(Number(lit) + 0.04).toFixed(2)};0.94;1`} />
              </g>
            ) : null}
          </g>
        );
      })}
      <Appear at={2.8}>
        <rect x="8" y="106" width="142" height="24" rx="12" fill={INK} stroke={GOLD} />
        <g style={{ color: GOLD }}>
          <Icon name="stroller" size={14} x={18} y={111} />
        </g>
        <Label x={40} y={122} color={GOLD} weight={600} anchor="start" size={11}>
          Stroller: partly
        </Label>
      </Appear>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* CivicSignal: a note becomes a report, and is stamped as one         */
/* ------------------------------------------------------------------ */

function SignalScene() {
  const lines = [
    { y: 36, width: 118, at: 0.18 },
    { y: 52, width: 92, at: 0.24 },
    { y: 68, width: 108, at: 0.3 },
  ];
  return (
    <>
      <rect x="10" y="14" width="146" height="112" rx="10" fill={SOFT} stroke={LINE} />
      {lines.map((line) => (
        <rect key={line.y} x="24" y={line.y} width={line.width} height="7" rx="3.5" fill={DIM} opacity="0.55">
          <Cycle attribute="width" values={`0;${line.width};${line.width};0`} times={`0;${line.at};0.93;1`} />
        </rect>
      ))}
      <Appear at={1.4}>
        <rect x="24" y="96" width="78" height="20" rx="10" fill="none" stroke={EMBER} />
        <Label x={63} y={110} color={EMBER} weight={600} spacing={1}>
          REPORTED
        </Label>
      </Appear>
      <g transform="translate(186 92) rotate(-10)">
        <g>
          <CycleTransform type="scale" values="2.4;2.4;0.92;1.06;1;1" times="0;0.3;0.37;0.41;0.45;1" />
          <Cycle attribute="opacity" values="0;0;1;1;0" times="0;0.3;0.35;0.94;1" />
          <rect x="-66" y="-16" width="132" height="32" rx="6" fill={INK} fillOpacity="0.92" stroke={EMBER} strokeWidth="2.5" />
          <Label weight={700} size={11} color={EMBER} spacing={1}>
            COMMUNITY REPORT
          </Label>
        </g>
      </g>
      <Appear at={2}>
        <Label x={186} y={132}>not an official complaint</Label>
      </Appear>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* SpaceFinder: seats fill from a sample timetable, some stay free     */
/* ------------------------------------------------------------------ */

const TAKEN = new Set([0, 1, 4, 6, 8, 11]);

function SpacesScene() {
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => {
        const x = 12 + (i % 4) * 36;
        const y = 16 + Math.floor(i / 4) * 34;
        const fill = (0.08 + i * 0.04).toFixed(2);
        return (
          <g key={i}>
            <rect x={x} y={y} width="28" height="24" rx="6" fill={SOFT} stroke={TAKEN.has(i) ? "none" : GOLD} />
            {TAKEN.has(i) ? (
              <rect x={x} y={y} width="28" height="24" rx="6" fill={LINE}>
                <Cycle attribute="opacity" values="0;0;1;1;0" times={`0;${fill};${(Number(fill) + 0.04).toFixed(2)};0.94;1`} />
              </rect>
            ) : null}
          </g>
        );
      })}
      <rect x="46" y="82" width="32" height="28" rx="8" fill="none" stroke={GOLD} strokeWidth="1.5">
        <Cycle attribute="opacity" values="1;0.15;1" dur={1.2} />
      </rect>
      <Label x={158} y={38} anchor="start">
        Study Room 2
      </Label>
      <Appear at={1.3}>
        <Label x={158} y={62} anchor="start" color={GOLD} size={22} weight={700}>
          6 of 12
        </Label>
        <Label x={158} y={79} anchor="start" color={CREAM} size={11} weight={600}>
          seats free
        </Label>
      </Appear>
      <Label x={158} y={96} anchor="start">
        capacity 12 · quiet
      </Label>
      <Label x={158} y={112} anchor="start">
        sample timetable
      </Label>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* FindIt: fixed rules connect a lost item to a found one              */
/* ------------------------------------------------------------------ */

function FoundScene() {
  return (
    <>
      <line x1="98" y1="40" x2="98" y2="104" stroke={GOLD} strokeWidth="1.5" pathLength={100} strokeDasharray="100">
        <Cycle attribute="stroke-dashoffset" values="100;100;0;0;100" times="0;0.15;0.45;0.93;1" />
      </line>
      <rect x="8" y="6" width="180" height="34" rx="8" fill={SOFT} stroke={LINE} />
      <Label x={18} y={20} anchor="start" size={9} spacing={1.5}>
        LOST
      </Label>
      <Label x={18} y={32} anchor="start" color={CREAM} size={11} weight={600}>
        Wallet, black leather
      </Label>
      <Pill x={8} y={50} text="Same kind +40" at={1} />
      <Pill x={93} y={50} text="Same colour +15" at={1.5} />
      <Pill x={189} y={50} text="+13 more" at={2} />
      <rect x="8" y="104" width="180" height="34" rx="8" fill={SOFT} stroke={LINE} />
      <Label x={18} y={118} anchor="start" size={9} color={EMBER} spacing={1.5}>
        FOUND
      </Label>
      <Label x={18} y={130} anchor="start" color={CREAM} size={11} weight={600}>
        Wallet · Lake steps
      </Label>
      <Appear at={3.2}>
        <rect x="140" y="111" width="46" height="20" rx="10" fill={INK} stroke={GOLD} />
        <Label x={163} y={125} color={GOLD} weight={600}>
          returned
        </Label>
      </Appear>
      <Appear at={2.5}>
        <Label x={226} y={112} size={9}>
          score
        </Label>
        <Label x={226} y={137} color={GOLD} size={27} weight={700}>
          63
        </Label>
      </Appear>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Lost phone: a code and a QR, and no phone number anywhere           */
/* ------------------------------------------------------------------ */

const CODE_ROWS = ["1111111", "1000001", "1011101", "1001000", "1010111", "1000101", "1111010"];

function PhoneScene() {
  return (
    <>
      <rect x="22" y="10" width="92" height="120" rx="12" fill={SOFT} stroke={CREAM} strokeWidth="1.5" />
      <rect x="30" y="18" width="76" height="104" rx="7" fill={INK} />
      <Label x={68} y={40} size={9}>
        lost phone
      </Label>
      <Appear at={0.5}>
        <Label x={68} y={68} color={CREAM} size={13} weight={700} spacing={1}>
          K7 M2 QX
        </Label>
      </Appear>
      <Appear at={0.8}>
        <Label x={68} y={86} size={9}>
          recovery code
        </Label>
      </Appear>
      {CODE_ROWS.map((row, r) => (
        <Appear key={row} at={0.9 + r * 0.12}>
          {row.split("").map((cell, c) =>
            cell === "1" ? <rect key={c} x={140 + c * 14} y={28 + r * 14} width="10" height="10" rx="2" fill={CREAM} /> : null,
          )}
        </Appear>
      ))}
      <Appear at={3.1}>
        <circle cx="112" cy="16" r="11" fill={GOLD} />
        <path d="M107 16l3.5 3.5 6.5-7" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Label x={128} y={21} anchor="start" color={CREAM} weight={600} size={11}>
          found
        </Label>
      </Appear>
      <Label x={192} y={135}>no number on the card</Label>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Touch Grass Together: three people converge, each for stated reasons */
/* ------------------------------------------------------------------ */

const MEMBERS = [
  { from: [-12, 124], to: [130, 44], initials: "A", me: true },
  { from: [272, 30], to: [104, 92], initials: "F", me: false },
  { from: [270, 134], to: [156, 92], initials: "K", me: false },
];

function CircleScene() {
  const [a, b, c] = MEMBERS.map((member) => member.to);
  return (
    <>
      {[
        [a, b],
        [a, c],
        [b, c],
      ].map(([p, q]) => (
        <line
          key={`${p[0]}-${q[0]}`}
          x1={p[0]}
          y1={p[1]}
          x2={q[0]}
          y2={q[1]}
          stroke={GOLD}
          strokeWidth="1.5"
          pathLength={100}
          strokeDasharray="100"
        >
          <Cycle attribute="stroke-dashoffset" values="100;100;0;0;100" times="0;0.24;0.34;0.93;1" />
        </line>
      ))}
      {MEMBERS.map((member) => (
        <g key={member.initials} transform={`translate(${member.to[0]} ${member.to[1]})`}>
          <CycleTransform
            type="translate"
            values={`${member.from[0]} ${member.from[1]};${member.to[0]} ${member.to[1]};${member.to[0]} ${member.to[1]};${member.from[0]} ${member.from[1]}`}
            times="0;0.22;0.93;1"
          />
          <circle r="15" fill={member.me ? GOLD : INK} stroke={member.me ? GOLD : CREAM} strokeWidth="1.5" />
          <Label y={4.5} color={member.me ? INK : CREAM} weight={700} size={12}>
            {member.initials}
          </Label>
        </g>
      ))}
      <Appear at={1.2}>
        <Label x={130} y={16}>
          2–4 people · 10 minutes · first names only
        </Label>
      </Appear>
      <Pill x={6} y={112} text="both building" at={1.6} color={CREAM} />
      <Pill x={92} y={112} text="ready like you" at={1.9} color={CREAM} />
      <Pill x={183} y={112} text="shared: AI" at={2.2} color={CREAM} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* PairUp: two people meet at a landmark, then walk on together        */
/* ------------------------------------------------------------------ */

/** The trail. Half way along it, by distance, is the landmark at (124, 60). */
const TRAIL = "M14 22 C 50 18, 44 96, 96 96 C 128 96, 112 44, 150 40 C 196 36, 196 120, 246 120";
const MEET = { x: 124, y: 60 };
const END = { x: 246, y: 120 };

function Walker({ from, color, rest }: { from: "start" | "end"; color: string; rest: { x: number; y: number } }) {
  const animate = useAnimate();
  return (
    <g transform={animate ? undefined : `translate(${rest.x} ${rest.y})`}>
      <circle r="9" fill={color} opacity="0.22" />
      <circle r="4.5" fill={color} stroke={INK} strokeWidth="1.5" />
      {animate ? (
        <animateMotion
          dur={`${LOOP}s`}
          repeatCount="indefinite"
          calcMode="linear"
          keyPoints={from === "start" ? "0;0.5;0.5;1" : "1;0.5;0.5;1"}
          keyTimes="0;0.4;0.5;0.9"
          path={TRAIL}
        />
      ) : null}
    </g>
  );
}

function PairScene() {
  return (
    <>
      <path d={TRAIL} fill="none" stroke={LINE} strokeWidth="2" strokeDasharray="5 5" />
      <Label x={34} y={12} anchor="start">
        no live location, ever
      </Label>
      <circle cx={MEET.x} cy={MEET.y} r="8" fill={GOLD} opacity="0.25">
        <Cycle attribute="r" values="8;8;24;8;8" times="0;0.36;0.45;0.54;1" />
      </circle>
      <circle cx={MEET.x} cy={MEET.y} r="4" fill={CREAM} />
      <Walker from="start" color={EMBER} rest={{ x: END.x - 8, y: END.y - 2 }} />
      <Walker from="end" color={GOLD} rest={{ x: END.x - 1, y: END.y - 9 }} />
      <Pill x={98} y={74} text="met here" at={2} />
      <Appear at={3.6}>
        <circle cx={END.x} cy={END.y} r="10" fill={GOLD} />
        <path d="M241 120l3.5 3.5 6.5-7" stroke={INK} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Appear>
      <Appear at={3.7}>
        <g style={{ color: GOLD }}>
          <Icon name="check" size={13} x={12} y={118} />
        </g>
        <Label x={30} y={129} anchor="start" color={CREAM} weight={600}>
          walked together
        </Label>
      </Appear>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The scenes, by module                                               */
/* ------------------------------------------------------------------ */

const SCENES = {
  supply: SupplyScene,
  places: PlacesScene,
  signal: SignalScene,
  circle: CircleScene,
  spaces: SpacesScene,
  found: FoundScene,
  phone: PhoneScene,
  pair: PairScene,
} satisfies Record<ModuleId, () => ReactNode>;

export function ModuleScene({ id, animate, label }: { id: ModuleId; animate: boolean; label: string }) {
  const Scene = SCENES[id];
  return (
    <SceneMotion.Provider value={animate}>
      <svg
        viewBox="0 0 260 140"
        data-loop={animate ? "" : undefined}
        className="block h-auto w-full"
        role="img"
        aria-label={label}
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <Scene />
      </svg>
    </SceneMotion.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* The hero: a signal travels the spine and sets the modules going     */
/* ------------------------------------------------------------------ */

const PIPELINE_SECONDS = 10;
/** The share of each loop in which the signal is moving. */
const TRAVEL = 0.88;

const NODES = [
  { x: 130, icon: "eye", step: "Notice", text: "a price, a bench, a problem" },
  { x: 375, icon: "sparkles", step: "Structure", text: "a form, a fixed rule, a model" },
  { x: 620, icon: "check", step: "Confirm", text: "a person checks every field" },
  { x: 865, icon: "zap", step: "Act", text: "pledge, book, report, claim, walk" },
] as const satisfies readonly { x: number; icon: IconName; step: string; text: string }[];

const MODULE_ICONS = [
  { icon: "cart", label: "SupplyCircle" },
  { icon: "pin", label: "Parkability" },
  { icon: "flag", label: "CivicSignal" },
  { icon: "users", label: "Together" },
  { icon: "building", label: "SpaceFinder" },
  { icon: "key", label: "FindIt" },
  { icon: "phone", label: "Lost phone" },
  { icon: "pair", label: "PairUp" },
] as const satisfies readonly { icon: IconName; label: string }[];

export function Pipeline({ animate }: { animate: boolean }) {
  return (
    <SceneMotion.Provider value={animate}>
      <svg
        viewBox="0 0 1000 285"
        data-loop={animate ? "" : undefined}
        className="block h-auto w-full"
        role="img"
        aria-label="A signal is noticed, structured, confirmed by a person and acted on, by eight modules"
        style={{ fontFamily: "var(--font-sans)" }}
      >
        <line x1="40" y1="104" x2="960" y2="104" stroke={LINE} strokeWidth="2" />
        <line x1="40" y1="104" x2="960" y2="104" stroke={GOLD} strokeWidth="2" strokeDasharray="4 16" strokeOpacity="0.7">
          <Cycle attribute="stroke-dashoffset" values="200;0" dur={2.5} />
        </line>
        {NODES.map((node, i) => {
          const t = TRAVEL * ((node.x - 40) / 920);
          const before = (t - 0.04).toFixed(3);
          const after = (t + 0.04).toFixed(3);
          const pulse = `0;${before};${after};${(t + 0.07).toFixed(3)};1`;
          return (
            <g key={node.step} transform={`translate(${node.x} 104)`}>
              <circle r="34" fill="none" stroke={GOLD} strokeWidth="2" opacity="0">
                <Cycle attribute="r" values="34;34;62;34;34" times={pulse} />
                <Cycle attribute="opacity" values="0;0;0.9;0;0" times={pulse} />
              </circle>
              <g>
                <CycleTransform type="scale" values="1;1;1.3;1;1" times={`0;${before};${t.toFixed(3)};${(t + 0.05).toFixed(3)};1`} />
                <circle r="34" fill={INK} stroke={LINE} strokeWidth="2" />
                <g style={{ color: CREAM }}>
                  <Icon name={node.icon} size={28} x={-14} y={-14} />
                </g>
              </g>
              <Label y={-48} size={11} spacing={2}>
                0{i + 1}
              </Label>
              <Label y={68} color={CREAM} size={17} weight={600}>
                {node.step}
              </Label>
              <Label y={88} size={12}>
                {node.text}
              </Label>
            </g>
          );
        })}
        {MODULE_ICONS.map((chip, i) => (
          <line key={chip.label} x1={75 + i * 122} y1="206" x2={75 + i * 122} y2="219" stroke={LINE} strokeWidth="1.5" />
        ))}
        {/* Act fans out into the eight modules. The line draws as the signal arrives. */}
        <path d="M899 104H975V206H75" fill="none" stroke={LINE} strokeWidth="1.5" pathLength={100} strokeDasharray="100">
          <Cycle attribute="stroke-dashoffset" values="100;100;0;0;100" times="0;0.86;0.91;0.985;1" />
        </path>
        {MODULE_ICONS.map((chip, i) => {
          const s = 0.9 + i * 0.011;
          return (
            <g key={chip.label} transform={`translate(${75 + i * 122} 236)`}>
              <rect x="-17" y="-17" width="34" height="34" rx="10" fill={SOFT} stroke={LINE} />
              <g style={{ color: DIM }}>
                <Icon name={chip.icon} size={18} x={-9} y={-9} />
              </g>
              <Label y={36} size={11}>
                {chip.label}
              </Label>
              <g>
                <rect x="-17" y="-17" width="34" height="34" rx="10" fill={GOLD} fillOpacity="0.16" stroke={GOLD} />
                <g style={{ color: GOLD }}>
                  <Icon name={chip.icon} size={18} x={-9} y={-9} />
                </g>
                <Cycle attribute="opacity" values="0;0;1;0.5;0" times={`0;${s.toFixed(3)};${(s + 0.006).toFixed(3)};${(s + 0.04).toFixed(3)};1`} />
              </g>
            </g>
          );
        })}
        {animate ? (
          <g>
            <circle r="18" fill={EMBER} opacity="0.22" />
            <circle r="7" fill={GOLD} />
            <animateMotion
              dur={`${PIPELINE_SECONDS}s`}
              repeatCount="indefinite"
              calcMode="linear"
              keyPoints="0;1;1"
              keyTimes={`0;${TRAVEL};1`}
              path="M40 104 L960 104"
            />
          </g>
        ) : null}
      </svg>
    </SceneMotion.Provider>
  );
}
