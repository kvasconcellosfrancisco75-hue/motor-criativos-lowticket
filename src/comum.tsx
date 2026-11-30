import React, { createContext, useContext } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Movimento, Tema, Tom, Transicao } from "./tipos";
import pop from "./sfx/pop.wav";
import whoosh from "./sfx/whoosh.wav";
import notif from "./sfx/notif.wav";
import caixa from "./sfx/caixa.wav";

export const SONS = { pop, whoosh, notif, caixa } as const;
export type Som = keyof typeof SONS;

export const r = (n: number) => Math.round(n * 100) / 100;
/** Alta precisão para escala e rotação: com 2 casas, o zoom lento sobe em degraus de 1% e "treme". */
export const rf = (n: number) => Math.round(n * 100000) / 100000;
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/* ---------- Tema ---------- */
export const TemaCtx = createContext<Tema | null>(null);
export const useTema = () => {
  const t = useContext(TemaCtx);
  if (!t) throw new Error("Tema não definido");
  return t;
};

/** Cores de fundo, texto e marca-texto para cada tom de cena. */
export const useCores = (tom: Tom = "claro") => {
  const t = useTema();
  if (tom === "escuro") return { fundo: t.escuro, texto: t.claro, destaque: t.destaque, marca: t.destaque, marcaTexto: t.texto };
  if (tom === "destaque") return { fundo: t.destaque, texto: t.texto, destaque: t.escuro, marca: t.escuro, marcaTexto: t.claro };
  return { fundo: t.claro, texto: t.texto, destaque: t.escuro, marca: t.destaque, marcaTexto: t.texto };
};

/** Escala vertical: 1 no 9:16 (1920 px de altura), menor no 4:5. */
export const useEscala = () => {
  const { height } = useVideoConfig();
  return height / 1920;
};

/** Margens seguras: o rodapé do Reels/Stories é coberto pela interface. */
export const usePad = (): React.CSSProperties => {
  const s = useEscala();
  return { padding: `${Math.round(240 * s)}px 80px ${Math.round(340 * s)}px`, flexDirection: "column" };
};

/* ---------- Animações ---------- */
export const usePop = (delay = 0, damping = 11) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: frame - delay, fps, config: { damping, stiffness: 170, mass: 0.7 } });
};
export const useFade = (delay = 0, dur = 8) => interpolate(useCurrentFrame(), [delay, delay + dur], [0, 1], clamp);

/* ---------- Fundo e transição ---------- */
export const Fundo: React.FC<{ tom?: Tom }> = ({ tom = "claro" }) => {
  const c = useCores(tom);
  const linha = tom === "escuro" ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.06)";
  return (
    <AbsoluteFill style={{ background: c.fundo }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${linha} 2px, transparent 2px), linear-gradient(90deg, ${linha} 2px, transparent 2px)`,
          backgroundSize: "90px 90px",
        }}
      />
      <AbsoluteFill style={{ background: "radial-gradient(1000px 800px at 78% 10%, rgba(255,255,255,0.18), transparent 70%)" }} />
    </AbsoluteFill>
  );
};

/** Cena com troca animada (whip, zoom, subir, girar…) na entrada e na saída e movimento de câmera opcional. */
export const Cena: React.FC<{
  from: number;
  dur: number;
  tom?: Tom;
  primeira?: boolean;
  ultima?: boolean;
  /** Como esta cena entra. */
  entrada?: Transicao;
  /** Como esta cena sai (normalmente igual à entrada da próxima). */
  saida?: Transicao;
  movimento?: Movimento;
  children: React.ReactNode;
}> = ({ from, dur, tom, primeira, ultima, entrada, saida, movimento, children }) => (
  <Sequence from={from} durationInFrames={dur}>
    <CenaInterna dur={dur} tom={tom} primeira={primeira} ultima={ultima} entrada={entrada} saida={saida} movimento={movimento} id={`whip${from}`}>
      {children}
    </CenaInterna>
    {!primeira && <Audio src={SONS.whoosh} volume={0.3} />}
  </Sequence>
);

type Pose = { tx: number; ty: number; sc: number; rot: number; op: number; bx: number; by: number };

/** Posição da cena durante a troca. p vai de 0 (em cena) a 1 (fora de cena). */
const poseDaTroca = (tipo: Transicao, p: number, entra: boolean, W: number, H: number): Pose => {
  const base: Pose = { tx: 0, ty: 0, sc: 1, rot: 0, op: 1, bx: 0, by: 0 };
  const d = entra ? 1 : -1;
  switch (tipo) {
    case "whip-esq":
      return { ...base, tx: -d * W * p, bx: 70 * p };
    case "subir":
      return { ...base, ty: d * H * p, by: 70 * p };
    case "descer":
      return { ...base, ty: -d * H * p, by: 70 * p };
    case "zoom-in": // a câmera "entra" na cena: a que sai cresce, a que entra cresce de longe
      return entra ? { ...base, sc: 1 - 0.45 * p, op: 1 - 0.6 * p, bx: 22 * p, by: 22 * p } : { ...base, sc: 1 + 0.9 * p, op: 1 - 0.5 * p, bx: 26 * p, by: 26 * p };
    case "zoom-out": // a câmera "se afasta": a que sai encolhe, a que entra vem de perto
      return entra ? { ...base, sc: 1 + 0.7 * p, op: 1 - 0.5 * p, bx: 22 * p, by: 22 * p } : { ...base, sc: 1 - 0.45 * p, op: 1 - 0.7 * p, bx: 18 * p, by: 18 * p };
    case "girar":
      return { ...base, rot: -d * 14 * p, sc: entra ? 1 - 0.4 * p : 1 + 0.6 * p, op: 1 - 0.7 * p, bx: 18 * p, by: 18 * p };
    default: // "whip"
      return { ...base, tx: d * W * p, bx: 70 * p };
  }
};

/** Deslocamento e escala de câmera ao longo da cena (t de 0 a 1). */
const camera = (m: Movimento | undefined, t: number) => {
  switch (m) {
    case "push":
      return { s: 1 + 0.06 * t, x: 0, y: 0 };
    case "pull":
      return { s: 1.06 - 0.06 * t, x: 0, y: 0 };
    case "esq":
      return { s: 1.05, x: 13 - 26 * t, y: 0 };
    case "dir":
      return { s: 1.05, x: -13 + 26 * t, y: 0 };
    case "sobe":
      return { s: 1.05, x: 0, y: 13 - 26 * t };
    case "desce":
      return { s: 1.05, x: 0, y: -13 + 26 * t };
    default:
      return { s: 1, x: 0, y: 0 };
  }
};

const CenaInterna: React.FC<{
  dur: number;
  tom?: Tom;
  primeira?: boolean;
  ultima?: boolean;
  entrada?: Transicao;
  saida?: Transicao;
  movimento?: Movimento;
  id: string;
  children: React.ReactNode;
}> = ({ dur, tom, primeira, ultima, entrada = "whip", saida = "whip", movimento, id, children }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const entra = primeira ? 0 : interpolate(f, [0, 8], [1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
  const sai = ultima ? 0 : interpolate(f, [dur - 7, dur], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const pose = sai > 0 ? poseDaTroca(saida, sai, false, width, height) : poseDaTroca(entrada, entra, true, width, height);
  const bx = r(pose.bx);
  const by = r(pose.by);
  const cam = camera(movimento, f / Math.max(1, dur));
  return (
    <AbsoluteFill
      style={{
        transform: `translate(${rf(pose.tx)}px, ${rf(pose.ty)}px) rotate(${rf(pose.rot)}deg) scale(${rf(pose.sc)})`,
        opacity: rf(pose.op),
        filter: bx > 0.5 || by > 0.5 ? `url(#${id})` : undefined,
      }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={`${bx} ${by}`} />
        </filter>
      </svg>
      <AbsoluteFill style={{ transform: `translate(${rf(cam.x)}px, ${rf(cam.y)}px) scale(${rf(cam.s)})` }}>
        <Fundo tom={tom} />
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Efeito: React.FC<{ em: number; som: Som; volume?: number }> = ({ em, som, volume = 0.5 }) => (
  <Sequence from={em} durationInFrames={40} layout="none">
    <Audio src={SONS[som]} volume={volume} />
  </Sequence>
);

/* ---------- Texto ---------- */
export const Titulo: React.FC<{ children: React.ReactNode; tamanho?: number; cor?: string; delay?: number; style?: React.CSSProperties }> = ({
  children,
  tamanho = 118,
  cor,
  delay = 0,
  style,
}) => {
  const t = useTema();
  const s = useEscala();
  const p = usePop(delay, 14);
  return (
    <div
      style={{
        fontFamily: t.fonteTitulo,
        fontWeight: 800,
        fontSize: Math.round(tamanho * Math.max(s, 0.78)),
        lineHeight: 1.04,
        letterSpacing: "-0.035em",
        color: cor ?? t.texto,
        opacity: Math.min(1, p * 1.6),
        transform: `translateY(${r((1 - p) * 60)}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Marca-texto que passa da esquerda para a direita. */
export const Marca: React.FC<{ children: React.ReactNode; delay?: number; fundo: string; texto: string }> = ({ children, delay = 0, fundo, texto }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [delay, delay + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <span
      style={{
        backgroundImage: `linear-gradient(${fundo}, ${fundo})`,
        backgroundRepeat: "no-repeat",
        backgroundSize: `${r(p * 100)}% 88%`,
        backgroundPosition: "0 60%",
        padding: "0 0.12em",
        margin: "0 -0.06em",
        borderRadius: 10,
        color: p > 0.4 ? texto : undefined,
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
      }}
    >
      {children}
    </span>
  );
};

/** Escreve uma frase destacando a palavra `marca` (se houver). */
export const FraseComMarca: React.FC<{ texto: string; marca?: string; delay: number; tom?: Tom }> = ({ texto, marca, delay, tom }) => {
  const c = useCores(tom);
  if (!marca || !texto.includes(marca)) return <>{texto}</>;
  const [antes, depois] = texto.split(marca);
  return (
    <>
      {antes}
      <Marca delay={delay} fundo={c.marca} texto={c.marcaTexto}>
        {marca}
      </Marca>
      {depois}
    </>
  );
};

export const Check: React.FC<{ tamanho?: number; fundo: string; traco: string }> = ({ tamanho = 40, fundo, traco }) => (
  <svg width={tamanho} height={tamanho} viewBox="0 0 40 40" style={{ flexShrink: 0 }}>
    <circle cx="20" cy="20" r="20" fill={fundo} />
    <path d="M11 21l6 6 12-13" stroke={traco} strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Número que rola com borrão vertical. */
export const Contagem: React.FC<{ ate: number; de?: number; delay?: number; dur?: number; tamanho?: number; cor: string; prefixo?: string; id: string }> = ({
  ate,
  de = 0,
  delay = 0,
  dur = 22,
  tamanho = 420,
  cor,
  prefixo = "",
  id,
}) => {
  const t = useTema();
  const s = useEscala();
  const f = useCurrentFrame();
  const p = interpolate(f, [delay, delay + dur], [0, 1], { ...clamp, easing: Easing.out(Easing.exp) });
  const bruto = interpolate(f, [delay, delay + dur], [0, 1], clamp);
  const velocidade = bruto >= 1 ? 0 : 1 - p;
  const valor = bruto >= 1 ? ate : Math.round(de + (ate - de) * p);
  const blur = r(velocidade * 34);
  return (
    <div
      style={{
        fontFamily: t.fonteTitulo,
        fontWeight: 800,
        fontSize: Math.round(tamanho * Math.max(s, 0.78)),
        lineHeight: 0.9,
        letterSpacing: "-0.05em",
        color: cor,
        opacity: f < delay ? 0 : 1,
        transform: `translateY(${r(velocidade * 70)}px)`,
        filter: blur > 0.5 ? `url(#${id})` : undefined,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id={id} y="-30%" height="160%">
          <feGaussianBlur stdDeviation={`0 ${blur}`} />
        </filter>
      </svg>
      {prefixo}
      {valor.toLocaleString("pt-BR")}
    </div>
  );
};

/** Personagem (imagem PNG transparente dos ativos do produto) entrando de baixo. */
export const Personagem: React.FC<{ arquivo?: string; altura: number; delay?: number; lado?: "esquerda" | "direita" | "centro"; tremer?: boolean }> = ({
  arquivo,
  altura,
  delay = 0,
  lado = "direita",
  tremer,
}) => {
  const f = useCurrentFrame();
  const s = useEscala();
  const p = usePop(delay, 10);
  if (!arquivo) return null;
  const h = altura * s;
  const t = Math.max(0, f - delay);
  const flutua = Math.sin(t / 14) * 8;
  const giro = tremer ? Math.sin(t * 1.7) * 1.2 : Math.sin(t / 20);
  const pos: React.CSSProperties =
    lado === "esquerda" ? { left: 60 } : lado === "centro" ? { left: "50%", marginLeft: `-${Math.round(h * 0.38)}px` } : { right: 60 };
  return (
    <Img
      src={staticFile(arquivo)}
      style={{
        position: "absolute",
        bottom: -40 * s,
        height: h,
        ...pos,
        transformOrigin: "50% 100%",
        transform: `translateY(${r((1 - p) * h * 0.7 + flutua)}px) rotate(${r(giro)}deg)`,
        opacity: Math.min(1, p * 3),
        filter: "drop-shadow(0 24px 40px rgba(0,0,0,0.28))",
      }}
    />
  );
};

export { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig };
