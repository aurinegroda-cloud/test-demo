import React from "react";
import {
  AbsoluteFill,
  Composition,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";

const anton = "Anton";
const poppins = "Poppins";
loadFont({ family: anton, url: staticFile("fonts/Anton-400.woff2"), weight: "400" });
loadFont({ family: poppins, url: staticFile("fonts/Poppins-600.woff2"), weight: "600" });
loadFont({ family: poppins, url: staticFile("fonts/Poppins-800.woff2"), weight: "800" });

const C = {
  rojo: "#C1272D",
  rojoOscuro: "#8E1B1F",
  amarillo: "#FFC93C",
  crema: "#FFF3DC",
  marron: "#3B1F0E",
  verde: "#25D366",
};

type Producto = {
  nombre: string[];
  emoji: string;
  precio: string;
  detalle: string;
};

export type Props = {
  negocio: string[];
  eslogan: string;
  productos: Producto[];
  whatsapp: string;
  ubicacion: string;
};

const defaultProps: Props = {
  negocio: ["COMIDAS", "ALEJANDRA"],
  eslogan: "Caseras y recién hechas",
  productos: [
    {
      nombre: ["EMPANADAS", "DE CARNE"],
      emoji: "🥟",
      precio: "$12.000",
      detalle: "LA DOCENA",
    },
    {
      nombre: ["ESFIJAS"],
      emoji: "🫓",
      precio: "$12.000",
      detalle: "LA DOCENA",
    },
    {
      nombre: ["PASTELES", "DE POLLO"],
      emoji: "🍗",
      precio: "$9.000",
      detalle: "LA DOCENA",
    },
  ],
  whatsapp: "",
  ubicacion: "",
};

const HOOK = 75;
const MARCA = 75;
const PRODUCTO = 90;
const DELIVERY = 80;
const CTA = 120;

const duracionTotal = (p: Props) =>
  HOOK + MARCA + PRODUCTO * p.productos.length + DELIVERY + CTA;

export const MyComposition = () => {
  return (
    <Composition
      id="ComidasAlejandra"
      component={ComidasAlejandra}
      durationInFrames={duracionTotal(defaultProps)}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: duracionTotal(props),
      })}
    />
  );
};

/* ---------- helpers ---------- */

const useSpring = (delay: number, damping = 12, stiffness = 180) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({
    frame: frame - delay,
    fps,
    config: { damping, stiffness, mass: 0.8 },
  });
};

/** Saca la escena con un zoom + fade en los últimos frames. */
const Salida: React.FC<{ dur: number; children: React.ReactNode }> = ({
  dur,
  children,
}) => {
  const frame = useCurrentFrame();
  const t = interpolate(frame, [dur - 8, dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
  return (
    <AbsoluteFill
      style={{ transform: `scale(${1 + t * 0.25})`, opacity: 1 - t }}
    >
      {children}
    </AbsoluteFill>
  );
};

/** Fondo con rayas diagonales que se desplazan. */
const Rayas: React.FC<{ a: string; b: string; vel?: number }> = ({
  a,
  b,
  vel = 2,
}) => {
  const frame = useCurrentFrame();
  const periodo = 160 * Math.SQRT2; // período horizontal de las rayas a 45°
  const off = (((frame * vel) % periodo) + periodo) % periodo;
  return (
    <AbsoluteFill style={{ backgroundColor: a, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: -periodo * 2,
          right: -periodo * 2,
          transform: `translateX(${off}px)`,
          backgroundImage: `repeating-linear-gradient(-45deg, ${a} 0px, ${a} 80px, ${b} 80px, ${b} 160px)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Palabra que "golpea" la pantalla: entra grande y se asienta. */
const Golpe: React.FC<{
  texto: string;
  delay: number;
  size: number;
  color: string;
  font?: string;
  rot?: number;
  sombra?: string;
}> = ({ texto, delay, size, color, font = anton, rot = 0, sombra }) => {
  const s = useSpring(delay, 10, 220);
  const scale = interpolate(s, [0, 1], [2.6, 1]);
  const opacity = interpolate(s, [0, 0.15], [0, 1], {
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        fontFamily: font,
        fontSize: size,
        lineHeight: 1,
        color,
        opacity,
        transform: `scale(${scale}) rotate(${rot}deg)`,
        textShadow: sombra ?? "none",
        whiteSpace: "nowrap",
        textAlign: "center",
      }}
    >
      {texto}
    </div>
  );
};

/** Sacudida de cámara breve cuando golpea una palabra. */
const useShake = (golpes: number[]) => {
  const frame = useCurrentFrame();
  let x = 0;
  let y = 0;
  for (const g of golpes) {
    const d = frame - g - 3;
    if (d >= 0 && d < 8) {
      const amp = (1 - d / 8) * 14;
      x += Math.sin(d * 2.7) * amp;
      y += Math.cos(d * 3.3) * amp;
    }
  }
  return `translate(${x}px, ${y}px)`;
};

/* ---------- escenas ---------- */

const EscenaHook: React.FC = () => {
  const golpes = [2, 14, 26, 40];
  const shake = useShake(golpes);
  const emoji = useSpring(52, 8, 160);
  const frame = useCurrentFrame();
  return (
    <Salida dur={HOOK}>
      <Rayas a={C.amarillo} b="#FFD35E" />
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          gap: 10,
          transform: shake,
        }}
      >
        <Golpe texto="¿TENÉS" delay={golpes[0]} size={170} color={C.marron} rot={-3} />
        <Golpe texto="ANTOJO" delay={golpes[1]} size={250} color={C.rojo} rot={2} />
        <Golpe texto="DE ALGO" delay={golpes[2]} size={170} color={C.marron} rot={-2} />
        <Golpe
          texto="RICO?"
          delay={golpes[3]}
          size={300}
          color={C.crema}
          rot={3}
          sombra={`10px 10px 0 ${C.rojo}`}
        />
        <div
          style={{
            fontSize: 190,
            marginTop: 30,
            transform: `scale(${emoji}) rotate(${Math.sin(frame / 5) * 10}deg)`,
          }}
        >
          😋
        </div>
      </AbsoluteFill>
    </Salida>
  );
};

const EscenaMarca: React.FC<{ negocio: string[]; eslogan: string }> = ({
  negocio,
  eslogan,
}) => {
  const frame = useCurrentFrame();
  const a = useSpring(0, 14, 160);
  const b = useSpring(8, 14, 160);
  const linea = interpolate(frame, [18, 34], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const sub = useSpring(30, 200, 120);
  return (
    <Salida dur={MARCA}>
      <Rayas a={C.rojo} b={C.rojoOscuro} vel={-2} />
      <AbsoluteFill
        style={{ justifyContent: "center", alignItems: "center" }}
      >
        <div
          style={{
            fontFamily: poppins,
            fontWeight: 800,
            fontSize: 56,
            color: C.amarillo,
            letterSpacing: 8,
            opacity: a,
            marginBottom: 20,
          }}
        >
          TE PRESENTAMOS
        </div>
        <div
          style={{
            fontFamily: anton,
            fontSize: 210,
            lineHeight: 1,
            color: C.crema,
            transform: `translateX(${interpolate(a, [0, 1], [-1100, 0])}px)`,
          }}
        >
          {negocio[0]}
        </div>
        <div
          style={{
            fontFamily: anton,
            fontSize: 190,
            lineHeight: 1.05,
            color: C.amarillo,
            transform: `translateX(${interpolate(b, [0, 1], [1100, 0])}px)`,
            textShadow: `8px 8px 0 ${C.rojoOscuro}`,
          }}
        >
          {negocio[1]}
        </div>
        <div
          style={{
            height: 16,
            width: 760 * linea,
            background: C.crema,
            borderRadius: 8,
            marginTop: 24,
          }}
        />
        <div
          style={{
            fontFamily: poppins,
            fontWeight: 600,
            fontSize: 60,
            color: C.crema,
            marginTop: 40,
            opacity: sub,
            transform: `translateY(${(1 - sub) * 40}px)`,
          }}
        >
          {eslogan}
        </div>
      </AbsoluteFill>
    </Salida>
  );
};

const EscenaProducto: React.FC<{ p: Producto; i: number }> = ({ p, i }) => {
  const frame = useCurrentFrame();
  const fondos: [string, string][] = [
    [C.crema, "#FBE7C2"],
    [C.amarillo, "#FFD35E"],
    [C.crema, "#FBE7C2"],
  ];
  const [fa, fb] = fondos[i % fondos.length];
  const emoji = useSpring(0, 9, 140);
  const sello = useSpring(30, 8, 200);
  const detalle = useSpring(42, 200, 140);
  const flota = Math.sin(frame / 8) * 14;
  const shake = useShake([30]);
  const letras = p.nombre.join("\n");
  let idx = 0;

  return (
    <Salida dur={PRODUCTO}>
      <Rayas a={fa} b={fb} vel={i % 2 ? -2 : 2} />
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          transform: shake,
          paddingTop: 40,
        }}
      >
        <div
          style={{
            fontSize: 300,
            transform: `translateY(${flota}px) scale(${emoji}) rotate(${interpolate(emoji, [0, 1], [-90, 0])}deg)`,
            filter: "drop-shadow(0 30px 30px rgba(0,0,0,0.25))",
          }}
        >
          {p.emoji}
        </div>
        <div style={{ marginTop: 30 }}>
          {letras.split("\n").map((linea, li) => (
            <div
              key={li}
              style={{
                display: "flex",
                justifyContent: "center",
                fontFamily: anton,
                fontSize: p.nombre.length > 1 ? 170 : 220,
                lineHeight: 1.05,
                color: li === 0 ? C.rojo : C.marron,
              }}
            >
              {linea.split("").map((ch, ci) => {
                const d = 6 + idx++ * 1.2;
                const t = interpolate(frame, [d, d + 8], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.back(2)),
                });
                return (
                  <span
                    key={ci}
                    style={{
                      display: "inline-block",
                      whiteSpace: "pre",
                      opacity: t,
                      transform: `translateY(${(1 - t) * 80}px)`,
                    }}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <div
          style={{
            marginTop: 50,
            background: C.rojo,
            color: C.crema,
            fontFamily: anton,
            fontSize: 150,
            lineHeight: 1,
            padding: "26px 60px 20px",
            borderRadius: 36,
            border: `8px solid ${C.marron}`,
            boxShadow: `14px 14px 0 ${C.marron}`,
            transform: `scale(${interpolate(sello, [0, 1], [3, 1])}) rotate(${interpolate(sello, [0, 1], [-25, -4])}deg)`,
            opacity: interpolate(sello, [0, 0.1], [0, 1], {
              extrapolateRight: "clamp",
            }),
          }}
        >
          {p.precio}
        </div>
        <div
          style={{
            marginTop: 34,
            fontFamily: poppins,
            fontWeight: 800,
            fontSize: 64,
            letterSpacing: 6,
            color: C.marron,
            opacity: detalle,
            transform: `translateY(${(1 - detalle) * 30}px)`,
          }}
        >
          {p.detalle}
        </div>
      </AbsoluteFill>
    </Salida>
  );
};

const EscenaDelivery: React.FC = () => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const moto = interpolate(frame, [0, 26], [width + 300, 0], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const rebote = Math.abs(Math.sin(frame / 3)) * 10;
  const golpes = [22, 36];
  const shake = useShake(golpes);
  const sinCargo = useSpring(golpes[1], 10, 220);
  return (
    <Salida dur={DELIVERY}>
      <Rayas a={C.rojo} b={C.rojoOscuro} vel={6} />
      <AbsoluteFill
        style={{
          justifyContent: "center",
          alignItems: "center",
          transform: shake,
        }}
      >
        <div
          style={{
            fontSize: 320,
            transform: `translateX(${moto}px) translateY(${-rebote}px)`,
          }}
        >
          🛵
        </div>
        <Golpe texto="DELIVERY" delay={golpes[0]} size={230} color={C.crema} rot={-3} />
        <div
          style={{
            marginTop: 30,
            transform: "rotate(3deg)",
          }}
        >
          <div
            style={{
              background: C.amarillo,
              padding: "10px 50px 0",
              borderRadius: 24,
              transform: `scale(${sinCargo})`,
            }}
          >
            <span
              style={{
                fontFamily: anton,
                fontSize: 190,
                lineHeight: 1.1,
                color: C.rojo,
              }}
            >
              SIN CARGO
            </span>
          </div>
        </div>
      </AbsoluteFill>
    </Salida>
  );
};

const IconoWhatsapp: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <path
      fill="#fff"
      d="M16 3C8.8 3 3 8.7 3 15.8c0 2.5.7 4.8 2 6.8L3 29l6.6-2c1.9 1 4.1 1.6 6.4 1.6 7.2 0 13-5.7 13-12.8S23.2 3 16 3z"
    />
    <path
      fill={C.verde}
      d="M16 5.3c-5.9 0-10.7 4.7-10.7 10.5 0 2.2.7 4.3 2 6l-1.3 3.9 4.1-1.3c1.7 1.1 3.7 1.7 5.9 1.7 5.9 0 10.7-4.7 10.7-10.5S21.9 5.3 16 5.3z"
    />
    <path
      fill="#fff"
      d="M12.2 10.3c-.3-.6-.5-.6-.8-.6h-.7c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.3 3.6 5.7 4.9 2.8 1.1 3.4.9 4 .8.6-.1 2-.8 2.2-1.6.3-.8.3-1.4.2-1.6-.1-.1-.3-.2-.7-.4l-2.3-1.1c-.3-.1-.5-.2-.8.2-.2.3-.9 1.1-1.1 1.3-.2.2-.4.3-.8.1-.3-.2-1.4-.5-2.7-1.7-1-.9-1.7-2-1.9-2.3-.2-.3 0-.5.1-.7l.6-.7c.2-.2.2-.4.4-.6.1-.2 0-.5 0-.6l-1-2.4z"
    />
  </svg>
);

const EscenaCTA: React.FC<{
  negocio: string[];
  whatsapp: string;
  ubicacion: string;
}> = ({ negocio, whatsapp, ubicacion }) => {
  const frame = useCurrentFrame();
  const t1 = useSpring(0, 12, 180);
  const pill = useSpring(14, 9, 180);
  const info = useSpring(30, 200, 120);
  const marca = useSpring(44, 12, 140);
  const pulso = 1 + Math.max(0, Math.sin((frame - 40) / 5)) * 0.05;
  return (
    <AbsoluteFill>
      <Rayas a={C.amarillo} b="#FFD35E" />
      <AbsoluteFill
        style={{ justifyContent: "center", alignItems: "center", padding: 80 }}
      >
        <div
          style={{
            fontFamily: anton,
            fontSize: 190,
            lineHeight: 1,
            color: C.marron,
            transform: `scale(${t1})`,
            textAlign: "center",
          }}
        >
          PEDÍ YA
          <br />
          <span style={{ color: C.rojo }}>POR</span>
        </div>
        <div
          style={{
            marginTop: 50,
            background: C.verde,
            borderRadius: 999,
            padding: "28px 60px 28px 36px",
            display: "flex",
            alignItems: "center",
            gap: 26,
            boxShadow: `12px 12px 0 ${C.marron}`,
            border: `6px solid ${C.marron}`,
            transform: `scale(${pill * (frame > 40 ? pulso : 1)})`,
          }}
        >
          <IconoWhatsapp size={150} />
          <span
            style={{
              fontFamily: anton,
              fontSize: whatsapp ? 110 : 130,
              color: "#fff",
              lineHeight: 1,
              whiteSpace: "nowrap",
            }}
          >
            {whatsapp || "WHATSAPP"}
          </span>
        </div>
        <div
          style={{
            marginTop: 60,
            fontFamily: poppins,
            fontWeight: 800,
            fontSize: 58,
            color: C.marron,
            textAlign: "center",
            opacity: info,
            transform: `translateY(${(1 - info) * 30}px)`,
            lineHeight: 1.35,
          }}
        >
          🛵 Delivery sin cargo
          {ubicacion ? (
            <>
              <br />
              📍 {ubicacion}
            </>
          ) : null}
        </div>
        <div
          style={{
            marginTop: 80,
            background: C.rojo,
            padding: "20px 50px 14px",
            borderRadius: 24,
            transform: `scale(${marca}) rotate(-2deg)`,
          }}
        >
          <span
            style={{
              fontFamily: anton,
              fontSize: 110,
              color: C.crema,
              lineHeight: 1.1,
              whiteSpace: "nowrap",
            }}
          >
            {negocio.join(" ")}
          </span>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- composición ---------- */

export const ComidasAlejandra: React.FC<Props> = (props) => {
  let from = 0;
  const seq = (dur: number) => {
    const f = from;
    from += dur;
    return { from: f, durationInFrames: dur };
  };
  return (
    <AbsoluteFill style={{ backgroundColor: C.marron }}>
      <Sequence {...seq(HOOK)} name="Gancho">
        <EscenaHook />
      </Sequence>
      <Sequence {...seq(MARCA)} name="Marca">
        <EscenaMarca negocio={props.negocio} eslogan={props.eslogan} />
      </Sequence>
      {props.productos.map((p, i) => (
        <Sequence key={i} {...seq(PRODUCTO)} name={p.nombre.join(" ")}>
          <EscenaProducto p={p} i={i} />
        </Sequence>
      ))}
      <Sequence {...seq(DELIVERY)} name="Delivery">
        <EscenaDelivery />
      </Sequence>
      <Sequence {...seq(CTA)} name="Pedidos">
        <EscenaCTA
          negocio={props.negocio}
          whatsapp={props.whatsapp}
          ubicacion={props.ubicacion}
        />
      </Sequence>
    </AbsoluteFill>
  );
};
