import React from "react";
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  Sequence,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";

/* ---------- fuentes (locales, en public/fonts) ---------- */

const script = "Great Vibes";
const serif = "Playfair Display";
const sans = "Montserrat";
loadFont({
  family: script,
  url: staticFile("fonts/GreatVibes-400.woff2"),
  weight: "400",
});
loadFont({
  family: serif,
  url: staticFile("fonts/PlayfairDisplay-500.woff2"),
  weight: "500",
});
loadFont({
  family: serif,
  url: staticFile("fonts/PlayfairDisplay-700.woff2"),
  weight: "700",
});
loadFont({
  family: sans,
  url: staticFile("fonts/Montserrat-600.woff2"),
  weight: "600",
});
loadFont({
  family: sans,
  url: staticFile("fonts/Montserrat-800.woff2"),
  weight: "800",
});

/* ---------- paleta del flyer ---------- */

const C = {
  crema: "#F7EEE3",
  cremaOscuro: "#EFE1CF",
  marron: "#4A2A17",
  marronMedio: "#7A4A2A",
  cobre: "#8A5A3B",
  verde: "#2F5D3A",
  verdeClaro: "#4E8A57",
  rojo: "#B8262D",
  rojoOscuro: "#861A20",
  oro: "#D4A64A",
  nieve: "#B9C3CE",
  whatsapp: "#2E8B57",
};

/* ---------- datos ---------- */

type Producto = { nombre: string; precio: string };

export type Props = {
  negocio: string;
  telefono: string;
  barrio: string;
  productos: Producto[];
  notaNoche: string;
};

const menuCompleto: Props = {
  negocio: "Comidas Alejandra",
  telefono: "385 543 6677",
  barrio: "Barrio Challua",
  productos: [
    { nombre: "Empanadas de carne", precio: "$12.000" },
    { nombre: "Sfijas triangulares", precio: "$12.000" },
    { nombre: "Empanadas de pollo", precio: "$10.000" },
  ],
  notaNoche: "Esta noche Sfijas y Empanadas",
};

const carneYSfijas: Props = {
  ...menuCompleto,
  productos: menuCompleto.productos.slice(0, 2),
};

const FPS = 30;
const INTRO = 150;
const MENU_BASE = 60;
const POR_PRODUCTO = 60;
const DELIVERY = 100;
const CIERRE = 160;

const durMenu = (p: Props) =>
  MENU_BASE + POR_PRODUCTO * p.productos.length + 30;
const duracionTotal = (p: Props) => INTRO + durMenu(p) + DELIVERY + CIERRE;

export const MyComposition = () => {
  return (
    <>
      <Composition
        id="MenuCompleto"
        component={ComidasAlejandra}
        durationInFrames={duracionTotal(menuCompleto)}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={menuCompleto}
        calculateMetadata={({ props }) => ({
          durationInFrames: duracionTotal(props),
        })}
      />
      <Composition
        id="CarneYSfijas"
        component={ComidasAlejandra}
        durationInFrames={duracionTotal(carneYSfijas)}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={carneYSfijas}
        calculateMetadata={({ props }) => ({
          durationInFrames: duracionTotal(props),
        })}
      />
    </>
  );
};

/* ---------- helpers ---------- */

const useSpring = (delay: number, damping = 14, stiffness = 140) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness } });
};

const useFade = (delay: number, dur = 18) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [delay, delay + dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
};

/** Entrada y salida suaves de cada escena. */
const Escena: React.FC<{ dur: number; children: React.ReactNode }> = ({
  dur,
  children,
}) => {
  const frame = useCurrentFrame();
  const entra = interpolate(frame, [0, 14], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const sale = interpolate(frame, [dur - 14, dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return (
    <AbsoluteFill
      style={{
        opacity: entra * (1 - sale),
        transform: `scale(${1.04 - entra * 0.04 + sale * 0.04})`,
        filter: `blur(${(1 - entra) * 8 + sale * 8}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

/* ---------- elementos decorativos (SVG) ---------- */

const Estrella: React.FC<{
  x: number;
  y: number;
  r: number;
  color?: string;
  o?: number;
}> = ({ x, y, r, color = C.oro, o = 1 }) => {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${x + rad * Math.cos(a)},${y + rad * Math.sin(a)}`);
  }
  return <polygon points={pts.join(" ")} fill={color} opacity={o} />;
};

const CopoNieve: React.FC<{
  x: number;
  y: number;
  r: number;
  o: number;
  rot: number;
}> = ({ x, y, r, o, rot }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={o}>
    {[0, 60, 120].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <line
          x1={-r}
          y1={0}
          x2={r}
          y2={0}
          stroke={C.nieve}
          strokeWidth={2}
          strokeLinecap="round"
        />
        <line
          x1={r * 0.55}
          y1={0}
          x2={r * 0.8}
          y2={-r * 0.22}
          stroke={C.nieve}
          strokeWidth={1.6}
        />
        <line
          x1={r * 0.55}
          y1={0}
          x2={r * 0.8}
          y2={r * 0.22}
          stroke={C.nieve}
          strokeWidth={1.6}
        />
        <line
          x1={-r * 0.55}
          y1={0}
          x2={-r * 0.8}
          y2={-r * 0.22}
          stroke={C.nieve}
          strokeWidth={1.6}
        />
        <line
          x1={-r * 0.55}
          y1={0}
          x2={-r * 0.8}
          y2={r * 0.22}
          stroke={C.nieve}
          strokeWidth={1.6}
        />
      </g>
    ))}
  </g>
);

/** Rama de pino: tallo con agujas a ambos lados. */
const Rama: React.FC<{ len: number; seed: string }> = ({ len, seed }) => {
  const agujas = [];
  const paso = 6;
  for (let t = 4; t < len; t += paso) {
    const nl =
      27 * (1 - (t / len) * 0.55) * (0.85 + random(`${seed}-${t}`) * 0.3);
    for (const lado of [-1, 1]) {
      const ang = (32 + random(`${seed}-${t}-${lado}`) * 12) * (Math.PI / 180);
      agujas.push(
        <line
          key={`${t}-${lado}`}
          x1={t}
          y1={0}
          x2={t + nl * Math.cos(ang)}
          y2={lado * nl * Math.sin(ang)}
          stroke={(t / paso + (lado > 0 ? 1 : 0)) % 2 ? C.verde : C.verdeClaro}
          strokeWidth={3.2}
          strokeLinecap="round"
        />,
      );
    }
  }
  return (
    <g>
      <line
        x1={0}
        y1={0}
        x2={len}
        y2={0}
        stroke="#5A4630"
        strokeWidth={3}
        strokeLinecap="round"
      />
      {agujas}
    </g>
  );
};

const Acebo: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}>
    {[-35, 35].map((a) => (
      <g key={a} transform={`rotate(${a})`}>
        <path
          d="M0 0 C 8 -10, 14 -4, 20 -12 C 24 -4, 30 -10, 36 -6 C 36 2, 44 4, 48 0 C 44 8, 36 6, 34 14 C 28 10, 22 16, 18 10 C 12 16, 6 8, 0 0 Z"
          fill={C.verde}
        />
        <line
          x1={2}
          y1={0}
          x2={44}
          y2={1}
          stroke={C.verdeClaro}
          strokeWidth={1.5}
        />
      </g>
    ))}
    <circle cx={-2} cy={-6} r={7} fill={C.rojo} />
    <circle cx={6} cy={2} r={7} fill={C.rojo} />
    <circle cx={-6} cy={4} r={7} fill={C.rojoOscuro} />
    <circle cx={-4} cy={-8} r={2} fill="#fff" opacity={0.7} />
    <circle cx={4} cy={0} r={2} fill="#fff" opacity={0.7} />
  </g>
);

const Mono: React.FC<{ s?: number }> = ({ s = 1 }) => (
  <g transform={`scale(${s})`}>
    {[1, -1].map((m) => (
      <g key={m} transform={`scale(${m} 1)`}>
        <path
          d="M0 0 C -26 -34, -74 -26, -62 6 C -54 26, -22 14, 0 0 Z"
          fill={C.rojo}
          stroke={C.rojoOscuro}
          strokeWidth={3}
        />
        <path
          d="M-4 4 L -30 58 L -18 52 L -12 64 L 6 8 Z"
          fill={C.rojo}
          stroke={C.rojoOscuro}
          strokeWidth={3}
        />
      </g>
    ))}
    <ellipse cx={0} cy={2} rx={12} ry={11} fill={C.rojoOscuro} />
  </g>
);

const GorroNavidad: React.FC = () => (
  <g>
    <path
      d="M-80 30 C -70 -40, 0 -90, 70 -70 C 100 -60, 118 -30, 122 0 C 92 -22, 60 -14, 60 30 Z"
      fill={C.rojo}
      stroke={C.rojoOscuro}
      strokeWidth={3}
    />
    <path
      d="M-20 -50 C 10 -70, 50 -70, 80 -55"
      stroke="#D84A50"
      strokeWidth={8}
      fill="none"
      opacity={0.6}
    />
    <rect
      x={-95}
      y={18}
      width={175}
      height={42}
      rx={21}
      fill="#FBF7F1"
      stroke="#E2D8CA"
      strokeWidth={3}
    />
    <circle
      cx={122}
      cy={4}
      r={22}
      fill="#FBF7F1"
      stroke="#E2D8CA"
      strokeWidth={3}
    />
  </g>
);

/** Corona navideña animada (ramas que brotan, círculo que se dibuja, gorro y moño). */
const Corona: React.FC<{ R: number; delay?: number }> = ({ R, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const N = 40;
  const ramas = [];
  for (let anillo = 0; anillo < 3; anillo++) {
    for (let i = 0; i < N; i++) {
      const th = ((i + anillo * 0.33) / N) * Math.PI * 2;
      const rr = R + [-16, 12, 36][anillo];
      const d = delay + i * 0.8 + anillo * 5;
      const s = spring({
        frame: frame - d,
        fps,
        config: { damping: 12, stiffness: 160 },
      });
      const jitter = (random(`j${anillo}-${i}`) - 0.5) * 30;
      ramas.push(
        <g
          key={`${anillo}-${i}`}
          transform={`translate(${rr * Math.cos(th)} ${rr * Math.sin(th)}) rotate(${(th * 180) / Math.PI + 90 + jitter + [25, -25, 10][anillo]}) scale(${s})`}
        >
          <Rama len={[96, 104, 84][anillo]} seed={`${anillo}-${i}`} />
        </g>,
      );
    }
  }
  const adornos = [];
  for (let i = 0; i < 9; i++) {
    const th = (i / 9) * Math.PI * 2 + 0.3;
    const s = spring({
      frame: frame - delay - 22 - i * 2,
      fps,
      config: { damping: 9, stiffness: 180 },
    });
    adornos.push(
      <g
        key={i}
        transform={`translate(${(R + 6) * Math.cos(th)} ${(R + 6) * Math.sin(th)}) rotate(${(th * 180) / Math.PI}) scale(${s})`}
      >
        <Acebo s={0.9} />
      </g>,
    );
  }
  const luces = [];
  for (let i = 0; i < 28; i++) {
    const th = (i / 28) * Math.PI * 2;
    const rr = R + (i % 2 ? 30 : -6);
    const tw = 0.5 + 0.5 * Math.sin(frame / 4 + i * 1.7);
    const ap = interpolate(frame, [delay + 30, delay + 45], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    luces.push(
      <g key={i} opacity={ap}>
        <circle
          cx={rr * Math.cos(th)}
          cy={rr * Math.sin(th)}
          r={11}
          fill="#FFE7A3"
          opacity={0.25 * tw}
        />
        <circle
          cx={rr * Math.cos(th)}
          cy={rr * Math.sin(th)}
          r={4}
          fill="#FFF3C4"
          opacity={0.6 + 0.4 * tw}
        />
      </g>,
    );
  }
  const circ = 2 * Math.PI * (R - 75);
  const dibujo = interpolate(frame, [delay + 8, delay + 45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const gorro = spring({
    frame: frame - delay - 38,
    fps,
    config: { damping: 10, stiffness: 120 },
  });
  const mono = spring({
    frame: frame - delay - 46,
    fps,
    config: { damping: 8, stiffness: 200 },
  });
  return (
    <g>
      <circle
        r={R - 75}
        fill="none"
        stroke={C.cobre}
        strokeWidth={3}
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - dibujo)}
        transform="rotate(-90)"
      />
      <circle
        r={R - 62}
        fill="none"
        stroke={C.cobre}
        strokeWidth={1.5}
        opacity={0.6}
        strokeDasharray={circ}
        strokeDashoffset={circ * (1 - dibujo)}
        transform="rotate(90)"
      />
      {ramas}
      {adornos}
      {luces}
      <g
        transform={`translate(${-30} ${-R - 30 - (1 - gorro) * 400}) rotate(${-8 + (1 - gorro) * -30})`}
        opacity={gorro > 0.01 ? 1 : 0}
      >
        <GorroNavidad />
      </g>
      <g
        transform={`translate(${R * 0.55} ${-R * 0.85}) rotate(30) scale(${mono})`}
      >
        <Mono s={0.8} />
      </g>
    </g>
  );
};

/** Ramas de pino en las esquinas inferiores, como el flyer. */
const Guirnalda: React.FC<{ flip?: boolean }> = ({ flip }) => {
  const frame = useCurrentFrame();
  const vaiven = Math.sin(frame / 20) * 1.5;
  const ramas = [];
  for (let i = 0; i < 9; i++) {
    const a = -8 - i * 10 + vaiven;
    ramas.push(
      <g key={i} transform={`rotate(${a})`}>
        <Rama len={150 + (i % 3) * 40} seed={`g${flip ? 1 : 0}-${i}`} />
      </g>,
    );
  }
  return (
    <g
      transform={
        flip ? "translate(1080 1920) scale(-1 1)" : "translate(0 1920)"
      }
    >
      {ramas}
      <g transform="translate(120 -70)">
        <Acebo s={1.2} />
      </g>
      <g transform="translate(60 -170) rotate(-60)">
        <Acebo s={1} />
      </g>
    </g>
  );
};

/** Fondo crema con nieve que cae, estrellas que titilan y guirnaldas. */
const Fondo: React.FC = () => {
  const frame = useCurrentFrame();
  const copos = Array.from({ length: 38 }, (_, i) => {
    const x0 = random(`x${i}`) * 1080;
    const y0 = random(`y${i}`) * 2000;
    const v = 1.2 + random(`v${i}`) * 2;
    const r = 8 + random(`r${i}`) * 14;
    const y = ((y0 + frame * v) % 2040) - 60;
    const x = x0 + Math.sin(frame / 30 + i) * 20;
    return (
      <CopoNieve
        key={i}
        x={x}
        y={y}
        r={r}
        o={0.35 + random(`o${i}`) * 0.4}
        rot={frame * v * 0.6}
      />
    );
  });
  const estrellas = Array.from({ length: 26 }, (_, i) => {
    const tw = 0.5 + 0.5 * Math.sin(frame / 6 + i * 2.3);
    return (
      <Estrella
        key={i}
        x={random(`sx${i}`) * 1080}
        y={random(`sy${i}`) * 1920}
        r={6 + random(`sr${i}`) * 8}
        o={0.35 + tw * 0.6}
      />
    );
  });
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 40%, ${C.crema} 0%, ${C.crema} 55%, ${C.cremaOscuro} 100%)`,
      }}
    >
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        {estrellas}
        {copos}
        <Guirnalda />
        <Guirnalda flip />
      </svg>
    </AbsoluteFill>
  );
};

/** Línea divisoria con estrellas y acebo. */
const Divisor: React.FC<{ delay: number; ancho?: number }> = ({
  delay,
  ancho = 620,
}) => {
  const t = useFade(delay, 22);
  return (
    <svg width={ancho + 120} height={70} style={{ overflow: "visible" }}>
      <g transform={`translate(${(ancho + 120) / 2} 35)`}>
        <line
          x1={(-ancho / 2) * t}
          y1={0}
          x2={(ancho / 2) * t}
          y2={0}
          stroke={C.cobre}
          strokeWidth={2.5}
        />
        <Estrella x={(-ancho / 2) * t} y={0} r={12} o={t} />
        <Estrella x={(ancho / 2) * t} y={0} r={12} o={t} />
        <g opacity={t}>
          <path
            d="M0 -12 C -10 -24, -24 -10, 0 12 C 24 -10, 10 -24, 0 -12 Z"
            fill={C.rojo}
          />
        </g>
      </g>
    </svg>
  );
};

/** Destellos dorados que salen de un punto. */
const Destellos: React.FC<{ delay: number }> = ({ delay }) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [delay, delay + 22], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  if (t <= 0 || t >= 1) return null;
  return (
    <svg
      width={600}
      height={300}
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        marginLeft: -300,
        marginTop: -150,
      }}
    >
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <Estrella
            key={i}
            x={300 + Math.cos(a) * 240 * t}
            y={150 + Math.sin(a) * 120 * t}
            r={14 * (1 - t) + 4}
            o={1 - t}
          />
        );
      })}
    </svg>
  );
};

const IconoWhatsapp: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <path
      fill="#fff"
      d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.8 2 6.8L3 29l6.6-2c1.9 1 4.1 1.6 6.4 1.6 7.2 0 13-5.7 13-12.8S23.2 3 16 3z"
    />
    <path
      fill={C.whatsapp}
      d="M16 5.3c-5.9 0-10.7 4.7-10.7 10.5 0 2.2.7 4.3 2 6l-1.3 3.9 4.1-1.3c1.7 1.1 3.7 1.7 5.9 1.7 5.9 0 10.7-4.7 10.7-10.5S21.9 5.3 16 5.3z"
    />
    <path
      fill="#fff"
      d="M12.2 10.3c-.3-.6-.5-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.3 3.6 5.7 4.9 2.8 1.1 3.4.9 4 .8.6-.1 2-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.7-.4l-2.3-1.1c-.3-.1-.5-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.8.1-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.6-.7c.2-.2.2-.4.4-.6.1-.2 0-.5 0-.6l-1-2.4z"
    />
  </svg>
);

/* ---------- escenas ---------- */

/** Corona con el nombre del negocio, teléfono y barrio (como el flyer). */
const Logo: React.FC<{ p: Props; delay: number; cy: number; R: number }> = ({
  p,
  delay,
  cy,
  R,
}) => {
  const frame = useCurrentFrame();
  const revela = interpolate(frame, [delay + 45, delay + 80], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
  const cel = useFade(delay + 78);
  const barrio = useFade(delay + 90);
  const corazon = useSpring(delay + 70, 8, 200);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <g transform={`translate(540 ${cy})`}>
          <Corona R={R} delay={delay} />
        </g>
      </svg>
      <div
        style={{
          position: "absolute",
          top: cy - 150,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div
          style={{
            fontFamily: script,
            fontSize: 98,
            color: C.marronMedio,
            lineHeight: 1.1,
            clipPath: `inset(-20% ${100 - revela}% -20% 0)`,
            textShadow: "0 2px 0 rgba(255,255,255,0.6)",
          }}
        >
          {p.negocio}
        </div>
        <div
          style={{
            fontSize: 40,
            transform: `scale(${corazon})`,
            color: C.rojo,
            marginTop: -4,
          }}
        >
          ❤
        </div>
        <div
          style={{
            fontFamily: serif,
            fontWeight: 500,
            fontSize: 60,
            color: C.marron,
            marginTop: 6,
            opacity: cel,
            transform: `translateY(${(1 - cel) * 20}px)`,
          }}
        >
          Cel {p.telefono}
        </div>
        <div
          style={{
            fontFamily: serif,
            fontWeight: 500,
            fontSize: 50,
            color: C.marronMedio,
            marginTop: 4,
            opacity: barrio,
            transform: `translateY(${(1 - barrio) * 20}px)`,
          }}
        >
          {p.barrio}
        </div>
      </div>
    </>
  );
};

const EscenaIntro: React.FC<{ p: Props }> = ({ p }) => {
  const hoy = useSpring(100, 10, 150);
  return (
    <Escena dur={INTRO}>
      <Logo p={p} delay={0} cy={820} R={420} />
      <div
        style={{
          position: "absolute",
          top: 1370,
          width: "100%",
          textAlign: "center",
          fontFamily: script,
          fontSize: 130,
          color: C.rojo,
          transform: `scale(${hoy}) rotate(-4deg)`,
        }}
      >
        ¡Hoy trabajamos!
      </div>
    </Escena>
  );
};

const ItemMenu: React.FC<{ prod: Producto; delay: number }> = ({
  prod,
  delay,
}) => {
  const frame = useCurrentFrame();
  const nombre = useSpring(delay, 16, 120);
  const precio = useSpring(delay + 12, 9, 200);
  const brillo = interpolate(frame, [delay + 12, delay + 40], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{ position: "relative", textAlign: "center", marginBottom: 44 }}
    >
      <Destellos delay={delay + 12} />
      <div
        style={{
          fontFamily: sans,
          fontWeight: 800,
          fontSize: 80,
          color: C.marron,
          lineHeight: 1.15,
          opacity: nombre,
          transform: `translateY(${(1 - nombre) * 60}px)`,
        }}
      >
        {prod.nombre}
      </div>
      <div
        style={{
          fontFamily: sans,
          fontWeight: 800,
          fontSize: 124,
          lineHeight: 1.1,
          color: C.marronMedio,
          opacity: Math.min(1, precio * 2),
          transform: `scale(${interpolate(precio, [0, 1], [2.2, 1])})`,
          textShadow: `0 0 ${30 * (1 - brillo)}px rgba(212,166,74,${1 - brillo})`,
        }}
      >
        {prod.precio}
      </div>
    </div>
  );
};

const EscenaMenu: React.FC<{ p: Props }> = ({ p }) => {
  const titulo = useSpring(4, 12, 140);
  return (
    <Escena dur={durMenu(p)}>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 40,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginBottom: 50,
            transform: `scale(${titulo})`,
          }}
        >
          <svg width={90} height={60} style={{ overflow: "visible" }}>
            <g transform="translate(60 30) rotate(180)">
              <Acebo s={1} />
            </g>
          </svg>
          <div
            style={{
              fontFamily: sans,
              fontWeight: 800,
              fontSize: 82,
              color: C.marronMedio,
              letterSpacing: 2,
            }}
          >
            MENÚ DE HOY
          </div>
          <svg width={90} height={60} style={{ overflow: "visible" }}>
            <g transform="translate(30 30)">
              <Acebo s={1} />
            </g>
          </svg>
        </div>
        {p.productos.map((prod, i) => (
          <ItemMenu
            key={prod.nombre}
            prod={prod}
            delay={MENU_BASE - 30 + i * POR_PRODUCTO}
          />
        ))}
      </AbsoluteFill>
    </Escena>
  );
};

const EscenaDelivery: React.FC<{ p: Props }> = ({ p }) => {
  const frame = useCurrentFrame();
  const moto = interpolate(frame, [0, 30], [1300, 0], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const salto = Math.abs(Math.sin(frame / 3.5)) * 8;
  const titulo = useSpring(18, 11, 150);
  const sub = useSpring(30, 11, 150);
  const nota = useFade(48);
  return (
    <Escena dur={DELIVERY}>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: 160,
        }}
      >
        <div
          style={{
            fontSize: 260,
            transform: `translateX(${moto}px) translateY(${-salto}px)`,
          }}
        >
          🛵
        </div>
        <div
          style={{
            fontFamily: serif,
            fontWeight: 700,
            fontSize: 130,
            color: C.marron,
            lineHeight: 1,
            transform: `scale(${titulo})`,
          }}
        >
          Delivery
        </div>
        <div
          style={{
            fontFamily: script,
            fontSize: 150,
            color: C.rojo,
            lineHeight: 1.1,
            transform: `scale(${sub}) rotate(-3deg)`,
          }}
        >
          sin cargo
        </div>
        <div style={{ marginTop: 50, opacity: nota }}>
          <Divisor delay={44} ancho={700} />
        </div>
        <div
          style={{
            marginTop: 20,
            fontFamily: sans,
            fontWeight: 600,
            fontSize: 50,
            color: C.marron,
            opacity: nota,
            transform: `translateY(${(1 - nota) * 20}px)`,
            textAlign: "center",
          }}
        >
          ★ {p.notaNoche} 😋 ★
        </div>
      </AbsoluteFill>
    </Escena>
  );
};

const EscenaCierre: React.FC<{ p: Props }> = ({ p }) => {
  const frame = useCurrentFrame();
  const boton = useSpring(70, 10, 160);
  const pulso =
    frame > 90 ? 1 + Math.max(0, Math.sin((frame - 90) / 6)) * 0.04 : 1;
  const info = useFade(88);
  const fiestas = useSpring(105, 12, 120);
  return (
    <Escena dur={CIERRE + 14}>
      <Logo p={p} delay={0} cy={700} R={400} />
      <div
        style={{
          position: "absolute",
          top: 1230,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            background: C.whatsapp,
            borderRadius: 999,
            padding: "22px 54px 22px 30px",
            boxShadow: "0 14px 30px rgba(74,42,23,0.25)",
            border: `4px solid ${C.oro}`,
            transform: `scale(${boton * pulso})`,
          }}
        >
          <IconoWhatsapp size={110} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{
                fontFamily: sans,
                fontWeight: 600,
                fontSize: 40,
                color: "#E9F7EE",
                lineHeight: 1.1,
              }}
            >
              Hacé tu pedido
            </span>
            <span
              style={{
                fontFamily: sans,
                fontWeight: 800,
                fontSize: 72,
                color: "#fff",
                lineHeight: 1.1,
              }}
            >
              {p.telefono}
            </span>
          </div>
        </div>
        <div
          style={{
            marginTop: 40,
            fontFamily: sans,
            fontWeight: 600,
            fontSize: 48,
            color: C.marron,
            opacity: info,
            textAlign: "center",
            lineHeight: 1.45,
          }}
        >
          🛵 Delivery sin cargo
          <br />
          📍 {p.barrio}
        </div>
        <div
          style={{
            marginTop: 20,
            fontFamily: script,
            fontSize: 120,
            color: C.rojo,
            transform: `scale(${fiestas})`,
          }}
        >
          ¡Felices Fiestas!
        </div>
      </div>
    </Escena>
  );
};

/* ---------- composición ---------- */

export const ComidasAlejandra: React.FC<Props> = (p) => {
  const { durationInFrames } = useVideoConfig();
  let from = 0;
  const seq = (dur: number) => {
    const f = from;
    from += dur;
    return { from: f, durationInFrames: dur };
  };
  return (
    <AbsoluteFill>
      <Fondo />
      <Sequence {...seq(INTRO)} name="Intro">
        <EscenaIntro p={p} />
      </Sequence>
      <Sequence {...seq(durMenu(p))} name="Menú de hoy">
        <EscenaMenu p={p} />
      </Sequence>
      <Sequence {...seq(DELIVERY)} name="Delivery">
        <EscenaDelivery p={p} />
      </Sequence>
      <Sequence {...seq(CIERRE)} name="Cierre">
        <EscenaCierre p={p} />
      </Sequence>
      <Audio
        src={staticFile("musica-navidad.wav")}
        volume={(f) =>
          interpolate(
            f,
            [0, 8, durationInFrames - 40, durationInFrames - 2],
            [0, 0.9, 0.9, 0],
            {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            },
          )
        }
      />
    </AbsoluteFill>
  );
};
