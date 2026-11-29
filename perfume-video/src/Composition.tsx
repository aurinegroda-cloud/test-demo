import React from "react";
import {
  AbsoluteFill,
  Composition,
  Easing,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";

// Variable fonts served locally from public/fonts
const serif = "Cormorant Garamond";
const sans = "Montserrat";
loadFont({
  family: serif,
  url: staticFile("fonts/cormorant.woff2"),
  weight: "300 700",
  style: "normal",
});
loadFont({
  family: serif,
  url: staticFile("fonts/cormorant-italic.woff2"),
  weight: "300 700",
  style: "italic",
});
loadFont({
  family: sans,
  url: staticFile("fonts/montserrat.woff2"),
  weight: "100 900",
  style: "normal",
});

type Props = {
  brand: string;
  subtitle: string;
  tagline: string;
};

const GOLD = "#d9b46a";
const GOLD_LIGHT = "#f6e2b0";

export const MyComposition = () => {
  return (
    <Composition
      id="Perfume"
      component={PerfumeAd}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{
        brand: "NOIR ÉLIXIR",
        subtitle: "Eau de Parfum",
        tagline: "Inolvidable por naturaleza",
      }}
    />
  );
};

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const Particles: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      {new Array(45).fill(0).map((_, i) => {
        const x = random(`x${i}`) * 1080;
        const startY = random(`y${i}`) * 2100;
        const speed = 0.6 + random(`s${i}`) * 1.6;
        const size = 2 + random(`r${i}`) * 6;
        const y = startY - frame * speed * 2;
        const drift = Math.sin(frame / 25 + i) * 14;
        const twinkle =
          0.35 + 0.65 * Math.abs(Math.sin(frame / (10 + (i % 7)) + i));
        const fadeIn = interpolate(frame, [0, 30], [0, 1], clamp);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + drift,
              top: ((y % 2100) + 2100) % 2100 - 90,
              width: size,
              height: size,
              borderRadius: "50%",
              background: GOLD_LIGHT,
              opacity: twinkle * fadeIn * 0.8,
              boxShadow: `0 0 ${size * 3}px ${GOLD}`,
              filter: size > 6 ? "blur(1.5px)" : undefined,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const Bottle: React.FC<{ sweep: number }> = ({ sweep }) => {
  // sweep goes from -1 (left of bottle) to 1 (right of bottle)
  const sweepX = 120 + sweep * 520;
  return (
    <svg width={640} height={900} viewBox="0 0 640 900">
      <defs>
        <linearGradient id="glass" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#2a1a10" />
          <stop offset="0.18" stopColor="#7a4a1c" />
          <stop offset="0.5" stopColor="#c98a3a" />
          <stop offset="0.82" stopColor="#7a4a1c" />
          <stop offset="1" stopColor="#24160c" />
        </linearGradient>
        <linearGradient id="liquid" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f1b25a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#8a4a14" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="cap" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#5c4318" />
          <stop offset="0.3" stopColor={GOLD} />
          <stop offset="0.5" stopColor={GOLD_LIGHT} />
          <stop offset="0.7" stopColor={GOLD} />
          <stop offset="1" stopColor="#4a3412" />
        </linearGradient>
        <linearGradient id="shine" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <clipPath id="bodyClip">
          <rect x="110" y="330" width="420" height="540" rx="46" />
        </clipPath>
      </defs>

      {/* Cap */}
      <rect x="225" y="40" width="190" height="200" rx="14" fill="url(#cap)" />
      {new Array(9).fill(0).map((_, i) => (
        <rect
          key={i}
          x={240 + i * 20}
          y={52}
          width={3}
          height={176}
          fill="#000"
          opacity={0.13}
        />
      ))}
      {/* Neck */}
      <rect x="262" y="240" width="116" height="60" fill="#3a2614" />
      <rect x="250" y="292" width="140" height="44" rx="8" fill="url(#cap)" />

      {/* Body */}
      <rect x="110" y="330" width="420" height="540" rx="46" fill="url(#glass)" />
      <g clipPath="url(#bodyClip)">
        <rect x="110" y="430" width="420" height="440" fill="url(#liquid)" />
        {/* inner bevel */}
        <rect
          x="140"
          y="360"
          width="360"
          height="480"
          rx="30"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.18"
          strokeWidth="3"
        />
        {/* static vertical highlight */}
        <rect x="150" y="350" width="26" height="500" rx="13" fill="#fff" opacity="0.22" />
        <rect x="470" y="350" width="10" height="500" rx="5" fill="#fff" opacity="0.12" />
        {/* animated light sweep */}
        <rect
          x={sweepX - 70}
          y="300"
          width="140"
          height="620"
          fill="url(#shine)"
          transform={`skewX(-18)`}
        />
      </g>

      {/* Label */}
      <rect
        x="200"
        y="560"
        width="240"
        height="130"
        fill="#0b0705"
        opacity="0.72"
        stroke={GOLD}
        strokeWidth="2"
      />
      <text
        x="320"
        y="625"
        textAnchor="middle"
        fill={GOLD_LIGHT}
        fontFamily={serif}
        fontSize="46"
        fontWeight={500}
        letterSpacing="10"
      >
        NOIR
      </text>
      <text
        x="320"
        y="665"
        textAnchor="middle"
        fill={GOLD}
        fontFamily={sans}
        fontSize="15"
        letterSpacing="6"
      >
        PARIS
      </text>
    </svg>
  );
};

export const PerfumeAd: React.FC<Props> = ({ brand, subtitle, tagline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Bottle entrance
  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 45 });
  const bottleY = interpolate(enter, [0, 1], [160, 0]);
  const bottleBlur = interpolate(enter, [0, 1], [24, 0]);
  const bottleOpacity = interpolate(frame, [0, 20], [0, 1], clamp);

  // Slow camera push for the whole shot
  const push = interpolate(frame, [0, 150], [1, 1.08], {
    easing: Easing.inOut(Easing.quad),
  });

  // Light sweep across the glass
  const sweep = interpolate(frame, [38, 78], [-1, 1.4], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });

  // Glow pulse
  const glow = interpolate(frame, [0, 40, 150], [0, 1, 0.85], clamp);

  // Brand reveal: letters fade up with widening tracking
  const brandProgress = interpolate(frame, [55, 95], [0, 1], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const subtitleOpacity = interpolate(frame, [85, 105], [0, 1], clamp);
  const lineWidth = interpolate(frame, [80, 110], [0, 260], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });
  const taglineOpacity = interpolate(frame, [108, 128], [0, 1], clamp);
  const taglineY = interpolate(frame, [108, 128], [24, 0], {
    ...clamp,
    easing: Easing.out(Easing.cubic),
  });

  const letters = brand.split("");

  return (
    <AbsoluteFill style={{ backgroundColor: "#050302" }}>
      <AbsoluteFill>
        {/* Background warm vignette */}
        <AbsoluteFill
          style={{
            background:
              "radial-gradient(ellipse at 50% 42%, #3b2410 0%, #140c06 45%, #050302 80%)",
          }}
        />
        {/* Glow behind bottle */}
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 40%, rgba(233,170,80,${
              0.45 * glow
            }) 0%, rgba(233,170,80,0) 38%)`,
          }}
        />

        <Particles />

        <AbsoluteFill style={{ transform: `scale(${push})` }}>
          {/* Bottle */}
          <div
            style={{
              position: "absolute",
              left: 220,
              top: 260,
              transform: `translateY(${bottleY}px)`,
              filter: `blur(${bottleBlur}px) drop-shadow(0 40px 60px rgba(0,0,0,0.7))`,
              opacity: bottleOpacity,
            }}
          >
            <Bottle sweep={sweep} />
          </div>
        </AbsoluteFill>

        {/* Text block */}
        <AbsoluteFill
          style={{
            justifyContent: "flex-end",
            alignItems: "center",
            paddingBottom: 230,
            textAlign: "center",
          }}
        >
          <div
            style={{
              fontFamily: serif,
              fontWeight: 300,
              fontSize: 112,
              color: GOLD_LIGHT,
              letterSpacing: interpolate(brandProgress, [0, 1], [2, 16]),
              whiteSpace: "pre",
              textShadow: "0 0 30px rgba(233,170,80,0.35)",
            }}
          >
            {letters.map((ch, i) => {
              const local = interpolate(
                brandProgress * (letters.length + 4) - i,
                [0, 4],
                [0, 1],
                clamp,
              );
              return (
                <span
                  key={i}
                  style={{
                    display: "inline-block",
                    opacity: local,
                    transform: `translateY(${(1 - local) * 30}px)`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </div>
          <div
            style={{
              width: lineWidth,
              height: 2,
              background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`,
              margin: "26px 0",
            }}
          />
          <div
            style={{
              fontFamily: sans,
              fontWeight: 300,
              fontSize: 44,
              letterSpacing: 14,
              textTransform: "uppercase",
              color: GOLD,
              opacity: subtitleOpacity,
            }}
          >
            {subtitle}
          </div>
          <div
            style={{
              fontFamily: serif,
              fontStyle: "italic",
              fontWeight: 300,
              fontSize: 54,
              color: "#efe3cc",
              marginTop: 40,
              opacity: taglineOpacity,
              transform: `translateY(${taglineY}px)`,
            }}
          >
            {tagline}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
