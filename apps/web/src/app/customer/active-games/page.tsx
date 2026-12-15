'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import api from '@/services/api';
import { usePublicGames, type PublicGameSummary } from '@/services/public';
import {
  useCustomerDashboard,
  useCustomerCampaigns,
  useClaimReward,
  useRedeemReward,
  usePlayGame,
  useDropBall,
  useGameEligibility,
  useRecordBusinessGameLinkInteraction,
} from '@/services/customer';
import { motion, AnimatePresence } from 'framer-motion';
import {
  beginPlinkoDrop,
  createPlinkoPhysicsState,
  resizePlinkoBoard,
  stepPlinkoPhysics,
} from '../plinko-physics';
import {
  Star,
  Volume2,
  VolumeX,
  X,
  Clock,
  ChevronLeft,
  Scissors,
  Coffee,
  Ticket,
  Heart,
  Store,
  Monitor,
  Compass,
  ArrowRight,
  Gamepad2,
  Gift,
  Trophy,
  Zap,
  RotateCcw,
  BadgeCheck
} from 'lucide-react';
import confetti from 'canvas-confetti';

/* ─── TYPES & THEMES ─── */

type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

type Prize = {
  title: string;
  value: string;
  type: 'coupon' | 'voucher' | 'product' | 'exclusive' | 'discount' | 'appointment';
  rarity: Rarity;
  details: string;
  image?: string;
  expiryDate?: string;
  terms?: string;
  actionUrl?: string | null;
  ctaLabel?: string;
};

type Campaign = {
  id: string;
  name?: string;
  businessName: string;
  businessCategory: string;
  theme?: 'fashion' | 'tech' | 'food' | 'barber' | 'beauty' | 'event' | 'mall';
  boxCount: number;
  description: string;
  prizes: Prize[];
  logo?: any;
  gameId?: string;
  gameName?: string;
  imageUrl?: string;
  ledBy?: 'Platform' | 'Business';
  businesses?: PublicGameSummary['businesses'];
  visualConfig?: PublicGameSummary['visualConfig'];
  physicsConfig?: GamePhysicsConfig;
  metadata?: {
    thumbnailUrl?: string;
    [key: string]: any;
  };
};

type GamePhysicsConfig = {
  pegDensity: 'low' | 'medium' | 'high';
  ballSpeed: 'slow' | 'normal' | 'fast';
  bounce: number;
};

type GameRequestError = {
  response?: {
    status?: number;
    data?: {
      error?: { message?: unknown };
      message?: unknown;
    };
  };
};

function getGameRequestErrorMessage(error: unknown, fallback: string) {
  const requestError = error as GameRequestError;
  if (requestError.response?.status === 401) {
    return 'Your session has expired. Please sign in again.';
  }
  const message = requestError.response?.data?.error?.message ?? requestError.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message)) {
    const messages = message.filter((item): item is string => typeof item === 'string' && !!item.trim());
    if (messages.length) return messages.join(', ');
  }
  if (!requestError.response) return 'Could not connect to the game service. Please try again.';
  return fallback;
}

const DEFAULT_GAME_PHYSICS: GamePhysicsConfig = {
  pegDensity: 'high',
  ballSpeed: 'normal',
  bounce: 0.6,
};

const PEG_COLUMNS: Record<GamePhysicsConfig['pegDensity'], number> = {
  low: 7,
  medium: 9,
  high: 11,
};

const BALL_SPEED_SETTINGS: Record<GamePhysicsConfig['ballSpeed'], { gravity: number; maxVelocity: number }> = {
  slow: { gravity: 210, maxVelocity: 680 },
  normal: { gravity: 280, maxVelocity: 840 },
  fast: { gravity: 350, maxVelocity: 1000 },
};

const THEMES = {
  fashion: { accent: '#f97316', icon: Store, bgImage: 'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&q=80' },
  tech: { accent: '#06b6d4', icon: Monitor, bgImage: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&q=80' },
  food: { accent: '#f43f5e', icon: Coffee, bgImage: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80' },
  barber: { accent: '#8b5cf6', icon: Scissors, bgImage: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&q=80' },
  beauty: { accent: '#ec4899', icon: Heart, bgImage: 'https://images.unsplash.com/photo-1522337660859-02fbefca4702?auto=format&fit=crop&q=80' },
  event: { accent: '#eab308', icon: Ticket, bgImage: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&q=80' },
  mall: { accent: '#10b981', icon: Compass, bgImage: 'https://images.unsplash.com/photo-1519567241046-7f5f4399e098?auto=format&fit=crop&q=80' }
};

const PRIZE_IMAGES = {
  appointment: 'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=400&q=80',
  discount: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=400&q=80',
  voucher: 'https://images.unsplash.com/photo-1549463591-24c188273390?auto=format&fit=crop&w=400&q=80',
  product: 'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=400&q=80',
  exclusive: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=400&q=80',
};

const BOX_COLORS = [
  'from-red-600 to-red-800',       // Red
  'from-purple-600 to-purple-800', // Purple
  'from-blue-600 to-blue-800',     // Blue
  'from-green-600 to-green-800',   // Green
  'from-orange-600 to-orange-800', // Orange
  'from-pink-600 to-pink-800',     // Pink
  'from-teal-600 to-teal-800',     // Teal
  'from-yellow-500 to-yellow-700', // Gold
];

const GAME_MUSIC_CHORDS = [
  [73.42, 110, 146.83, 174.61, 220, 293.66],
  [58.27, 87.31, 116.54, 146.83, 174.61, 220],
  [49, 73.42, 98, 116.54, 146.83, 196, 220],
  [55, 82.41, 110, 146.83, 164.81, 220, 246.94],
] as const;

const SWEEPER_Y = 45;

/* ─── PLINKO PHYSICS COMPONENT ─── */

const ArcadePlinkoBoard = ({
  activeGame,
  onLanded,
  playSound,
  dropTrigger,
  targetBoxIndex,
  physicsConfig,
  onStateChange
}: {
  activeGame: Campaign,
  onLanded: () => void,
  playSound: (type: any) => void,
  dropTrigger: number,
  targetBoxIndex: number | null,
  physicsConfig: GamePhysicsConfig,
  onStateChange: (state: 'sweeping' | 'dropping' | 'landed') => void
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const prizeImagesRef = useRef<Record<number, HTMLImageElement>>({});

  const [gameState, setGameState] = useState<'sweeping' | 'dropping' | 'landed'>('sweeping');
  const gameStateRef = useRef(gameState);
  const playSoundRef = useRef(playSound);
  const onLandedRef = useRef(onLanded);
  gameStateRef.current = gameState;
  playSoundRef.current = playSound;
  onLandedRef.current = onLanded;

  useEffect(() => {
    // Preload prize images
    activeGame.prizes.forEach((prize, index) => {
      if (prize.image) {
        const img = new Image();
        img.src = prize.image;
        img.onload = () => {
          prizeImagesRef.current[index] = img;
        };
      }
    });
  }, [activeGame]);

  useEffect(() => {
    if (onStateChange) onStateChange(gameState);
  }, [gameState, onStateChange]);

  useEffect(() => {
    if (dropTrigger > 0 && gameStateRef.current === 'sweeping' && targetBoxIndex !== null) {
      beginPlinkoDrop(physics.current, targetBoxIndex);
      playSoundRef.current('suspense');
      gameStateRef.current = 'dropping';
      setGameState('dropping');
    }
  }, [dropTrigger, targetBoxIndex]);

  const physics = useRef(createPlinkoPhysicsState());

  useEffect(() => {
    const p = physics.current;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    p.width = 0;
    p.height = 0;
    p.targetBoxIndex = null;
    p.ball.phase = 'sweeping';
    p.ball.isDropping = false;
    p.sweepDirection = 1;
    gameStateRef.current = 'sweeping';
    setGameState('sweeping');

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      p.dpr = dpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const context = canvas.getContext('2d');
      context?.setTransform(dpr, 0, 0, dpr, 0, 0);
      resizePlinkoBoard(p, width, height, activeGame.boxCount, PEG_COLUMNS[physicsConfig.pegDensity]);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    return () => observer.disconnect();
  }, [activeGame, physicsConfig]);

  useEffect(() => {
    let afId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const p = physics.current;
    const speedSettings = BALL_SPEED_SETTINGS[physicsConfig.ballSpeed];

    const trail: { x: number, y: number, life: number }[] = [];
    const sparkles: { x: number, y: number, vx: number, vy: number, life: number, color: string }[] = [];
    let frameCount = 0;
    let lastFrameTime = 0;
    let animationTime = 0;
    let accumulator = 0;
    let trailTimer = 0;
    let lastCollisionSoundAt = 0;
    let landedAtTime = 0;
    let didLand = false;
    const fixedStep = 1 / 120;
    const tuning = { ...speedSettings, bounce: physicsConfig.bounce };
    const randomSparkColor = () => ['#facc15', '#f97316', '#a78bfa', '#38bdf8', '#fb7185'][Math.floor(Math.random() * 5)];

    const draw = () => {
      afId = requestAnimationFrame(draw);
      const now = performance.now();
      const frameDelta = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.15) : 0;
      lastFrameTime = now;
      animationTime += frameDelta;
      frameCount = Math.floor(animationTime * 60);

      // ── IMMERSIVE GRADIENT BACKGROUND ──
      if (!p.width || !p.height) return;
      ctx.clearRect(0, 0, p.width, p.height);
      const bgGrad = ctx.createLinearGradient(0, 0, 0, p.height);
      bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
      bgGrad.addColorStop(0.5, 'rgba(255, 247, 237, 0.7)'); // orange-50
      bgGrad.addColorStop(1, 'rgba(255, 237, 213, 0.85)'); // orange-100
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, p.width, p.height);

      // Subtle animated particles (warm/sunlight particles)
      ctx.save();
      for (let s = 0; s < 40; s++) {
        const sx = ((s * 137.5 + frameCount * 0.1) % p.width);
        const sy = ((s * 89.3 + frameCount * 0.05) % (p.height * 0.6));
        const pulse = Math.sin(frameCount * 0.03 + s) * 0.5 + 0.5;
        ctx.beginPath();
        ctx.arc(sx, sy, 1 + pulse * 1.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.1 + pulse * 0.2})`; // subtle orange
        ctx.fill();
      }
      ctx.restore();

      if (gameStateRef.current === 'sweeping' && frameDelta > 0) {
        p.ball.x += p.sweepSpeed * p.sweepDirection * frameDelta;
        if (p.ball.x < p.ball.radius + 20 || p.ball.x > p.width - p.ball.radius - 20) {
          p.ball.x = Math.max(p.ball.radius + 20, Math.min(p.width - p.ball.radius - 20, p.ball.x));
          p.sweepDirection *= -1;
        }
      }

      if (p.ball.isDropping && !didLand) {
        accumulator += frameDelta;
        let steps = 0;
        while (accumulator >= fixedStep && steps < 20) {
          const result = stepPlinkoPhysics(
            p,
            fixedStep,
            tuning,
          );
          accumulator -= fixedStep;
          steps++;

          for (const impact of result.impacts) {
            if (sparkles.length < 100) {
              for (let sparkle = 0; sparkle < 3; sparkle++) {
                sparkles.push({
                  x: impact.x,
                  y: impact.y,
                  vx: (Math.random() - 0.5) * 180,
                  vy: (Math.random() - 0.5) * 180,
                  life: 0.55,
                  color: randomSparkColor(),
                });
              }
            }
          }
          if (result.impacts.length && now - lastCollisionSoundAt > 90) {
            playSoundRef.current('click');
            lastCollisionSoundAt = now;
          }
          if (result.landed) {
            didLand = true;
            landedAtTime = animationTime;
            gameStateRef.current = 'landed';
            setGameState('landed');
            playSoundRef.current('click');
            onLandedRef.current();
            break;
          }
        }
        if (steps === 20) accumulator = 0;

        if (p.ball.isDropping && frameDelta > 0) {
          trailTimer += frameDelta;
          while (trailTimer >= 0.022) {
            trail.push({ x: p.ball.x, y: p.ball.y, life: 0.48 });
            trailTimer -= 0.022;
          }
          if (trail.length > 36) trail.splice(0, trail.length - 36);
        }
      }

      // ── Draw Sparkles ──
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx * frameDelta;
        sp.y += sp.vy * frameDelta;
        sp.vy += 180 * frameDelta;
        sp.life -= frameDelta * 1.8;
        if (sp.life <= 0) { sparkles.splice(i, 1); continue; }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2 * sp.life, 0, Math.PI * 2);
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = sp.life;
        ctx.shadowColor = sp.color;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
      }

      // ── Draw Trail ──
      for (let i = trail.length - 1; i >= 0; i--) {
        const t = trail[i];
        t.life -= frameDelta * 2.1;
        if (t.life <= 0) { trail.splice(i, 1); continue; }

        ctx.beginPath();
        ctx.arc(t.x, t.y, p.ball.radius * t.life * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(250, 204, 21, ${t.life * 0.6})`;
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // ── Sweeper Line (animated glow) ──
      if (gameStateRef.current === 'sweeping') {
        const glowPulse = Math.sin(frameCount * 0.08) * 0.3 + 0.7;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(20, SWEEPER_Y);
        ctx.lineTo(p.width - 20, SWEEPER_Y);
        const lineGrad = ctx.createLinearGradient(20, SWEEPER_Y, p.width - 20, SWEEPER_Y);
        lineGrad.addColorStop(0, '#f97316'); // orange-500
        lineGrad.addColorStop(0.5, '#facc15'); // yellow-400
        lineGrad.addColorStop(1, '#f97316'); // orange-500
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.shadowColor = '#fb923c';
        ctx.shadowBlur = 10 * glowPulse;
        ctx.stroke();
        ctx.restore();
      }

      // ── Draw Pegs (Vibrant Light Mode Glow) ──
      const pegColors = ['#f97316', '#0ea5e9', '#10b981', '#f43f5e', '#8b5cf6'];
      for (let pi = 0; pi < p.pegs.length; pi++) {
        const peg = p.pegs[pi];
        const pegColor = pegColors[pi % pegColors.length];
        const breathe = Math.sin(frameCount * 0.04 + pi * 0.5) * 0.15 + 0.85;

        // Outer glow
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.radius + 3, 0, Math.PI * 2);
        ctx.fillStyle = `${pegColor}22`; // slightly stronger for light mode
        ctx.shadowColor = pegColor;
        ctx.shadowBlur = 6 * breathe;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Core peg
        ctx.beginPath();
        ctx.arc(peg.x, peg.y, peg.radius, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(peg.x - 2, peg.y - 2, 0, peg.x, peg.y, peg.radius);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, pegColor);
        g.addColorStop(1, `${pegColor}88`);
        ctx.fillStyle = g;
        ctx.shadowColor = pegColor;
        ctx.shadowBlur = 4;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Inner highlight
        ctx.beginPath();
        ctx.arc(peg.x - 1.5, peg.y - 1.5, peg.radius * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fill();

        // Flash overlay when hit
        if (peg.flash > 0.05) {
          ctx.beginPath();
          ctx.arc(peg.x, peg.y, peg.radius + peg.flash * 14, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(250, 204, 21, ${peg.flash * 0.5})`;
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 30;
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // ── Draw Bins / Guides ──
      ctx.lineWidth = 1;
      p.bins.forEach((bin, i) => {
        // Draw solid physical divider walls between bins
        if (i > 0) {
          const wallX = bin.x;
          const wallTop = p.height - 115;
          const wallBottom = p.height;
          const wallWidth = 4;

          // Wall shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
          ctx.fillRect(wallX - wallWidth / 2 + 1, wallTop + 2, wallWidth, wallBottom - wallTop);

          // Wall body gradient
          const wallGrad = ctx.createLinearGradient(wallX - wallWidth / 2, 0, wallX + wallWidth / 2, 0);
          wallGrad.addColorStop(0, '#c2410c');
          wallGrad.addColorStop(0.5, '#f97316');
          wallGrad.addColorStop(1, '#ea580c');
          ctx.fillStyle = wallGrad;
          ctx.fillRect(wallX - wallWidth / 2, wallTop, wallWidth, wallBottom - wallTop);

          // Wall highlight edge
          ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
          ctx.fillRect(wallX - wallWidth / 2, wallTop, 1, wallBottom - wallTop);

          // Top cap
          ctx.beginPath();
          ctx.arc(wallX, wallTop, wallWidth, 0, Math.PI * 2);
          ctx.fillStyle = '#fb923c';
          ctx.fill();
        }

        // 3D Gift Box
        const boxSize = Math.min(bin.width * 0.7, 48);
        const boxX = bin.x + (bin.width - boxSize) / 2;
        const boxY = p.height - boxSize - 22;

        const colorPair = BOX_COLORS[i % BOX_COLORS.length].replace('from-', '').replace('to-', '').split(' ');
        const mainColor = colorPair[0].replace(/-\d+$/, '');

        const colors: Record<string, { light: string, dark: string, glow: string }> = {
          red: { light: '#ef4444', dark: '#991b1b', glow: '#ef444466' },
          purple: { light: '#a855f7', dark: '#6b21a8', glow: '#a855f766' },
          blue: { light: '#3b82f6', dark: '#1e40af', glow: '#3b82f666' },
          green: { light: '#22c55e', dark: '#166534', glow: '#22c55e66' },
          orange: { light: '#f97316', dark: '#9a3412', glow: '#f9731666' },
          pink: { light: '#ec4899', dark: '#9d174d', glow: '#ec489966' },
          teal: { light: '#14b8a6', dark: '#115e59', glow: '#14b8a666' },
          yellow: { light: '#eab308', dark: '#854d0e', glow: '#eab30866' }
        };

        const theme = colors[mainColor] || colors.yellow;

        // Box glow
        ctx.shadowColor = theme.glow;
        ctx.shadowBlur = 15;

        // Box body
        ctx.fillStyle = theme.dark;
        const radius = 6;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxSize, boxSize, radius);
        ctx.fill();

        // Box face gradient
        const boxG = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxSize);
        boxG.addColorStop(0, theme.light);
        boxG.addColorStop(1, theme.dark);
        ctx.fillStyle = boxG;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxSize, boxSize - 4, radius);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Ribbon
        ctx.fillStyle = '#facc15';
        ctx.shadowColor = 'rgba(250,204,21,0.3)';
        ctx.shadowBlur = 6;
        ctx.fillRect(boxX + boxSize / 2 - 3, boxY, 6, boxSize - 4);
        ctx.fillRect(boxX, boxY + boxSize / 2 - 3, boxSize, 6);
        ctx.shadowBlur = 0;

        // Center knot
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.roundRect(boxX + boxSize / 2 - 7, boxY + boxSize / 2 - 7, 14, 14, 3);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.max(8, boxSize * 0.2)}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🎁', bin.x + bin.width / 2, boxY + boxSize / 2);

        // Text below box
        ctx.fillStyle = '#ea580c'; // darker orange
        ctx.font = `900 ${Math.max(6, boxSize * 0.13)}px "Inter", sans-serif`;
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText('MYSTERY BOX', bin.x + bin.width / 2, p.height - 10);
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; // dark text
        ctx.font = `bold ${Math.max(4, boxSize * 0.09)}px sans-serif`;
        ctx.fillText('SURPRISE REWARD', bin.x + bin.width / 2, p.height - 3);
      });

      // ── Draw Ball (Gold Coin with premium metallic shine) ──
      // Outer glow ring
      ctx.beginPath();
      ctx.arc(p.ball.x, p.ball.y, p.ball.radius + 6, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.15)';
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = gameStateRef.current === 'landed' ? 42 : 35;
      ctx.fill();
      ctx.shadowBlur = 0;

      if (gameStateRef.current === 'landed') {
        const pulse = Math.max(0, 1 - (animationTime - landedAtTime) / 0.45);
        ctx.beginPath();
        ctx.arc(p.ball.x, p.ball.y, p.ball.radius + 5 + (1 - pulse) * 13, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse * 0.65})`;
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Coin body
      ctx.beginPath();
      ctx.arc(p.ball.x, p.ball.y, p.ball.radius, 0, Math.PI * 2);
      const bg = ctx.createRadialGradient(p.ball.x - 3, p.ball.y - 3, 0, p.ball.x, p.ball.y, p.ball.radius);
      bg.addColorStop(0, '#fef9c3');
      bg.addColorStop(0.3, '#fde047');
      bg.addColorStop(0.7, '#f59e0b');
      bg.addColorStop(1, '#b45309');
      ctx.fillStyle = bg;
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 20;
      ctx.fill();
      ctx.shadowBlur = 0;

      // Coin edge ring
      ctx.beginPath();
      ctx.arc(p.ball.x, p.ball.y, p.ball.radius - 1.5, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Inner star
      ctx.font = `${p.ball.radius}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#92400e';
      ctx.fillText('★', p.ball.x, p.ball.y + 1);

      // Specular highlight
      ctx.beginPath();
      ctx.arc(p.ball.x - p.ball.radius * 0.25, p.ball.y - p.ball.radius * 0.25, p.ball.radius * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fill();
    };

    afId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(afId);
  }, [activeGame, physicsConfig]);

  const handleDrop = () => {
    if (gameState === 'sweeping') {
      physics.current.ball.isDropping = true;
      playSound('suspense');
      setGameState('dropping');
    }
  };

  return (
    <div className="flex flex-col items-center w-full relative h-full">

      {gameState === 'sweeping' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 whitespace-nowrap">
          <span className="text-orange-900 font-black text-sm md:text-lg leading-none tracking-wider uppercase" style={{ textShadow: '0 0 15px rgba(255,255,255,0.9), 0 2px 4px rgba(249,115,22,0.3)' }}>
            TAP <span className="text-orange-600">STOP</span> TO DROP THE COIN!
          </span>
        </div>
      )}

      <div ref={containerRef} className="relative w-full flex-1 min-h-[550px] rounded-2xl overflow-hidden shadow-2xl bg-orange-50/50 border border-orange-100">
        {/* SECTOR BACKGROUND IMAGE */}
        <div
          className="absolute inset-0 z-0 bg-cover bg-center opacity-90 mix-blend-soft-light"
          style={{
            backgroundImage: `url(${activeGame.imageUrl || THEMES[(activeGame.theme || (
              activeGame.businessCategory?.toLowerCase().includes('tech') ? 'tech' :
                activeGame.businessCategory?.toLowerCase().includes('food') ? 'food' :
                  activeGame.businessCategory?.toLowerCase().includes('fashion') ? 'fashion' :
                    activeGame.businessCategory?.toLowerCase().includes('barber') ? 'barber' :
                      activeGame.businessCategory?.toLowerCase().includes('beauty') ? 'beauty' :
                        activeGame.businessCategory?.toLowerCase().includes('event') ? 'event' :
                          'mall'
            )) as keyof typeof THEMES]?.bgImage})`
          }}
        />
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full touch-none z-10" />
      </div>

    </div>
  );
};


/* ─── GAME ONBOARDING WIZARD ─── */
const GameOnboardingWizard = ({ game, onConfirm, onCancel }: { game: Campaign, onConfirm: () => void, onCancel: () => void }) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (step === 0) {
      const timer = setTimeout(() => setStep(1), 3500);
      return () => clearTimeout(timer);
    } else if (step === 1) {
      const timer = setTimeout(() => setStep(2), 4500);
      return () => clearTimeout(timer);
    } else if (step === 2) {
      const timer = setTimeout(() => setStep(3), 3000);
      return () => clearTimeout(timer);
    }
  }, [step]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-900/90 backdrop-blur-md overflow-hidden"
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-orange-500/20 via-transparent to-transparent pointer-events-none" />

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.div key="instructions" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 1.2, opacity: 0 }} className="text-center px-4">
            <Gamepad2 className="w-24 h-24 text-orange-500 mx-auto mb-6 animate-bounce" />
            <h2 className="text-4xl md:text-5xl font-black text-white mb-4 tracking-wider uppercase">How to Play</h2>
            <p className="text-xl text-stone-300 max-w-md mx-auto leading-relaxed">Drop the coin, navigate the pegs, and let physics decide your fate! Are you feeling lucky?</p>
          </motion.div>
        )}

        {step === 1 && (
          <motion.div key="rewards" initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }} className="text-center w-full max-w-4xl px-4">
            <h2 className="text-3xl md:text-4xl font-black text-white mb-8 tracking-wider uppercase">Epic Rewards Await</h2>
            <div className="flex flex-wrap justify-center gap-4">
              {game.prizes.slice(0, 6).map((prize, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.15 }}
                  className="bg-white/10 border border-white/20 p-4 rounded-2xl backdrop-blur-md flex flex-col items-center justify-center gap-2 w-36 h-36"
                >
                  <Gift className="w-10 h-10 text-orange-400" />
                  <span className="text-white font-bold text-sm line-clamp-2 text-center">{prize.title}</span>
                  <span className="text-orange-300 text-xs font-black tracking-widest uppercase">{prize.value}</span>
                </motion.div>
              ))}
              {game.prizes.length > 6 && (
                <div className="bg-white/5 border border-white/10 p-4 rounded-2xl flex items-center justify-center w-36 h-36">
                  <span className="text-white/50 font-bold tracking-widest uppercase">+ More!</span>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div key="shuffle" initial={{ opacity: 0, scale: 2 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} className="text-center">
            <div className="relative">
              <Gift className="w-40 h-40 text-orange-500 mx-auto animate-[spin_0.5s_ease-in-out_infinite]" />
              <div className="absolute inset-0 bg-orange-500 blur-3xl opacity-50 rounded-full animate-pulse" />
            </div>
            <h2 className="text-3xl font-black text-white mt-8 tracking-wider uppercase">Shuffling Rewards...</h2>
            <p className="text-orange-300 mt-2 font-bold text-lg animate-pulse">Packing the mystery boxes!</p>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div key="ready" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center bg-white/10 backdrop-blur-xl p-8 md:p-12 rounded-3xl border border-white/20 max-w-lg w-full mx-4 shadow-[0_0_50px_rgba(249,115,22,0.3)]">
            <Trophy className="w-20 h-20 text-orange-500 mx-auto mb-6 drop-shadow-[0_0_15px_rgba(249,115,22,0.8)]" />
            <h2 className="text-4xl font-black text-white mb-2 tracking-wider uppercase">Ready to Play?</h2>
            <p className="text-stone-300 mb-8 text-lg">The boxes are shuffled and the board is set. Time to test your luck!</p>
            <div className="flex flex-col gap-4">
              <button onClick={onConfirm} className="w-full py-4 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-400 hover:to-red-400 text-white rounded-2xl font-black text-lg tracking-widest uppercase shadow-[0_0_20px_rgba(249,115,22,0.5)] hover:scale-105 active:scale-95 transition-all">
                Yes, Let's Go!
              </button>
              <button onClick={onCancel} className="w-full py-4 bg-white/5 hover:bg-white/10 text-stone-300 rounded-2xl font-bold tracking-wider uppercase transition-colors">
                No, Back to Games
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

/* ─── MAIN ARCADE PAGE ─── */

function ArcadeGamesPageContent() {
  const searchParams = useSearchParams();
  const campaignId = searchParams.get('campaignId');
  const sessionId = searchParams.get('sessionId');
  const router = useRouter();

  const { data: profileData } = useCustomerDashboard();
  const { data: campaignsData } = useCustomerCampaigns();
  const activeGamesQuery = usePublicGames();
  const claimMutation = useClaimReward();
  const redeemMutation = useRedeemReward();
  const recordBusinessGameLink = useRecordBusinessGameLinkInteraction();
  const playGame = usePlayGame();
  const { mutate: startGameMutation } = playGame;
  const dropBall = useDropBall();

  const profile = profileData?.profile ?? profileData ?? {};
  const ACTIVE_CAMPAIGNS: Campaign[] = useMemo(
    () => campaignsData?.campaigns ?? campaignsData ?? [],
    [campaignsData],
  );
  const activeGames = activeGamesQuery.data ?? [];
  const publicGameSlug = searchParams.get('game');
  const publicGameBusinessId = searchParams.get('businessId');

  const [activeGame, setActiveGame] = useState<Campaign | null>(null);
  const [selectedIntroGame, setSelectedIntroGame] = useState<Campaign | null>(null);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [wonPrize, setWonPrize] = useState<Prize | null>(null);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [showLossModal, setShowLossModal] = useState(false);
  const [lossLabel, setLossLabel] = useState<string>('Try Again');
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);
  const [dropError, setDropError] = useState<string | null>(null);
  const [rewardActionError, setRewardActionError] = useState<string | null>(null);
  const [dropOutcome, setDropOutcome] = useState<any>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);
  const startedPublicGameSlug = useRef<string | null>(null);
  const activeGameEligibility = useGameEligibility(
    { gameId: activeGame?.gameId, businessId: selectedBusinessId || undefined },
    {
      enabled: Boolean(
        activeGame?.gameId &&
        (activeGame.ledBy !== 'Business' || selectedBusinessId),
      ),
    },
  );
  const [physicsConfig, setPhysicsConfig] = useState<GamePhysicsConfig>(DEFAULT_GAME_PHYSICS);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activityFeed, setActivityFeed] = useState<any[]>([]);
  const [showRewards, setShowRewards] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastClickSoundAtRef = useRef(0);

  const [plinkoState, setPlinkoState] = useState<'sweeping' | 'dropping' | 'landed'>('sweeping');
  const [dropTrigger, setDropTrigger] = useState(0);
  const hasGameSession = Boolean(currentSessionId || sessionId);

  const categoryTheme = useMemo(() => {
    if (!activeGame) return 'mall';
    const cat = activeGame.businessCategory?.toLowerCase() || '';
    if (cat.includes('tech')) return 'tech';
    if (cat.includes('food') || cat.includes('dining') || cat.includes('kitchen')) return 'food';
    if (cat.includes('fashion') || cat.includes('style')) return 'fashion';
    if (cat.includes('barber')) return 'barber';
    if (cat.includes('beauty') || cat.includes('salon')) return 'beauty';
    if (cat.includes('event')) return 'event';
    return 'mall';
  }, [activeGame]);

  const handleSelectGame = useCallback((game: Campaign, selectedBusiness?: string) => {
    const businessId = game.ledBy === 'Business'
      ? selectedBusiness ?? (game.businesses?.length === 1 ? game.businesses[0].id : undefined)
      : undefined;
    setActiveGame(game);
    setSelectedBusinessId(businessId ?? '');
    setPhysicsConfig(game.physicsConfig ?? DEFAULT_GAME_PHYSICS);
    setEligibilityError(null);
    setDropError(null);
    setDropOutcome(null);
    setDropTargetIndex(null);
    setCurrentSessionId(null);

    if (game.ledBy === 'Business' && !businessId) return;

    startGameMutation(
      {
        ...(game.gameId ? { gameId: game.gameId } : {}),
        ...(businessId ? { businessId } : {}),
      },
      {
        onSuccess: (res: any) => {
          setPhysicsConfig(res?.physicsConfig ?? game.physicsConfig ?? DEFAULT_GAME_PHYSICS);
          if (res?.sessionId) {
            setCurrentSessionId(res.sessionId);
          }
        },
        onError: (err: any) => {
          const errMsg = getGameRequestErrorMessage(
            err,
            'You are not eligible to play this game right now.',
          );
          setEligibilityError(errMsg);
        }
      }
    );
  }, [startGameMutation]);

  const startActiveGame = () => {
    if (!activeGame || (activeGame.ledBy === 'Business' && !selectedBusinessId)) return;
    if (activeGameEligibility.data?.eligible === false) {
      setEligibilityError('Game play limit reached');
      return;
    }
    if (activeGame.ledBy === 'Business' && activeGame.gameId) {
      setEligibilityError(null);
      recordBusinessGameLink.mutate(
        { gameId: activeGame.gameId, businessId: selectedBusinessId },
        {
          onSuccess: () => handleSelectGame(activeGame, selectedBusinessId),
          onError: (error: unknown) =>
            setEligibilityError(getGameRequestErrorMessage(error, 'Could not verify this business game link.')),
        },
      );
      return;
    }
    handleSelectGame(activeGame, selectedBusinessId || undefined);
  };

  // Auto-select game if campaignId is provided
  useEffect(() => {
    if (campaignId && ACTIVE_CAMPAIGNS.length > 0) {
      const foundGame = ACTIVE_CAMPAIGNS.find((c: Campaign) => c.id === campaignId) || null;
      if (foundGame) {
        setActiveGame(foundGame);
        if (sessionId) {
          setCurrentSessionId(sessionId);
          setPhysicsConfig(foundGame.physicsConfig ?? DEFAULT_GAME_PHYSICS);
        } else {
          handleSelectGame(foundGame);
        }
      }
    }
  }, [campaignId, ACTIVE_CAMPAIGNS, sessionId, handleSelectGame]);

  useEffect(() => {
    if (!publicGameSlug) {
      startedPublicGameSlug.current = null;
      return;
    }
    if (!activeGamesQuery.data || startedPublicGameSlug.current === publicGameSlug) return;
    const publicGame = activeGamesQuery.data.find((game) => game.slug === publicGameSlug);
    if (!publicGame) return;

    const game: Campaign = {
      id: publicGame.id,
      gameId: publicGame.id,
      name: publicGame.name,
      gameName: publicGame.name,
      businessName: publicGame.name,
      businessCategory: 'mall',
      boxCount: publicGame.boxCount,
      description: publicGame.description ?? '',
      prizes: [],
      imageUrl: publicGame.imageUrl ?? undefined,
      ledBy: publicGame.ledBy,
      businesses: publicGame.businesses,
      visualConfig: publicGame.visualConfig,
    };

    startedPublicGameSlug.current = publicGameSlug;
    setActiveGame(game);
    const requestedBusiness = publicGame.businesses.find(({ id }) => id === publicGameBusinessId);
    setSelectedBusinessId(
      requestedBusiness?.id ??
      (publicGame.businesses.length === 1 ? publicGame.businesses[0].id : ''),
    );
    setPhysicsConfig(DEFAULT_GAME_PHYSICS);
    setEligibilityError(null);
    setDropError(null);
    setDropOutcome(null);
    setDropTargetIndex(null);
    setCurrentSessionId(null);
  }, [publicGameSlug, publicGameBusinessId, activeGamesQuery.data]);



  const getAudioContext = useCallback(() => {
    if (typeof window === 'undefined' || !window.AudioContext) return null;
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      return audioContextRef.current;
    }

    audioContextRef.current = new AudioContext();
    return audioContextRef.current;
  }, []);

  const playSound = useCallback((type: 'click' | 'victory' | 'suspense') => {
    if (!soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch((error) => console.error('Unable to resume game audio', error));
    }

    const now = ctx.currentTime;
    if (type === 'click') {
      if (now - lastClickSoundAtRef.current < 0.06) return;
      lastClickSoundAtRef.current = now;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(240, now);
      oscillator.frequency.exponentialRampToValueAtTime(125, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.035, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.14);
      return;
    }

    if (type === 'suspense') {
      [
        { frequency: 55, peak: 0.065, wave: 'sine' as OscillatorType },
        { frequency: 110, peak: 0.022, wave: 'triangle' as OscillatorType },
      ].forEach(({ frequency, peak, wave }) => {
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(frequency, now);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.33, now + 3);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 3);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
        oscillator.start(now);
        oscillator.stop(now + 3.05);
      });
      return;
    }

    [146.83, 185, 220, 277.18, 329.63].forEach((frequency, index) => {
      const startAt = now + index * 0.08;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(0.045, startAt + 0.2);
      gain.gain.setValueAtTime(0.045, startAt + 1.2);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 2.2);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 2.25);
    });
  }, [getAudioContext, soundEnabled]);

  const fireVictoryConfetti = useCallback(() => {
    const duration = 3000;
    const end = Date.now() + duration;
    (function frame() {
      confetti({ particleCount: 5, angle: 60, spread: 55, origin: { x: 0 }, colors: ['#ffeb3b', '#ff9800', '#f44336'] });
      confetti({ particleCount: 5, angle: 120, spread: 55, origin: { x: 1 }, colors: ['#ffeb3b', '#ff9800', '#f44336'] });
      if (Date.now() < end) requestAnimationFrame(frame);
    }());
  }, []);

  const requestDrop = useCallback(() => {
    if (!activeGame) return;
    if ((!currentSessionId && !sessionId) || dropBall.isPending || dropOutcome) return;
    const targetSessionId = (currentSessionId || sessionId)!;
    setDropError(null);
    dropBall.mutate(
      { sessionId: targetSessionId },
      {
        onSuccess: (res: any) => {
          const landingSlot = res?.animation?.landingSlot;
          if (!Number.isInteger(landingSlot) || landingSlot < 0 || landingSlot >= activeGame.boxCount) {
            setDropError('The game returned an invalid landing box. Please restart the game.');
            return;
          }
          setDropError(null);
          setDropOutcome(res);
          setDropTargetIndex(landingSlot);
          setDropTrigger((current) => current + 1);
        },
        onError: (err: any) => {
          console.error('Drop ball error:', err);
          const message = getGameRequestErrorMessage(
            err,
            'Unable to resolve this drop. Please try again.',
          );
          setDropError(typeof message === 'string' ? message : 'Unable to resolve this drop. Please try again.');
        }
      }
    );
  }, [activeGame, currentSessionId, sessionId, dropBall, dropOutcome]);

  const handlePlinkoLanded = useCallback(() => {
    if (!dropOutcome) return;
    const res = dropOutcome;
    setDropOutcome(null);
    setDropTargetIndex(null);

    if (res?.isWin && res?.reward) {
      setWonPrize({
        title: res.reward.name,
        value: res.reward.value || 'Custom Value',
        type: res.reward.type?.toLowerCase() || 'voucher',
        rarity: res.box?.rarity || 'rare',
        details: res.box?.label || res.reward.name,
        expiryDate: '30 days',
        terms: 'Valid at storefront',
        actionUrl: res.reward.actionUrl ?? null,
        ctaLabel: res.reward.ctaLabel || 'Get Now',
      });
      setRewardActionError(null);
      playSound('victory');
      fireVictoryConfetti();
      setTimeout(() => setShowVictoryModal(true), 800);
    } else {
      setLossLabel(res?.box?.label || 'Try Again');
      setTimeout(() => setShowLossModal(true), 800);
    }
  }, [dropOutcome, playSound, fireVictoryConfetti]);

  const resetGame = () => {
    playSound('click');
    setWonPrize(null);
    setShowVictoryModal(false);
    setShowLossModal(false);
    const currentCampaign = activeGame;
    setActiveGame(null);
    if (currentCampaign) {
      setTimeout(() => {
        handleSelectGame(
          currentCampaign,
          currentCampaign.ledBy === 'Business' ? selectedBusinessId : undefined,
        );
      }, 100);
    }
  };

  useEffect(() => {
    if (!activeGame || !soundEnabled) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch((error) => console.error('Unable to resume game music', error));
    }

    const musicBus = ctx.createGain();
    const lowPass = ctx.createBiquadFilter();
    const delay = ctx.createDelay(1);
    const feedback = ctx.createGain();
    const wet = ctx.createGain();
    musicBus.gain.value = 0.24;
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 900;
    lowPass.Q.value = 0.4;
    delay.delayTime.value = 0.38;
    feedback.gain.value = 0.18;
    wet.gain.value = 0.12;

    musicBus.connect(lowPass);
    lowPass.connect(ctx.destination);
    lowPass.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(ctx.destination);

    let chordIndex = 0;
    let nextChordAt = ctx.currentTime + 0.1;
    const scheduleChord = (frequencies: readonly number[], startAt: number) => {
      frequencies.forEach((frequency, index) => {
        const oscillator = ctx.createOscillator();
        const envelope = ctx.createGain();
        oscillator.type = index === 0 ? 'sine' : 'triangle';
        oscillator.frequency.setValueAtTime(frequency, startAt);
        envelope.gain.setValueAtTime(0.0001, startAt);
        envelope.gain.linearRampToValueAtTime(index === 0 ? 0.11 : 0.055, startAt + 0.7);
        envelope.gain.setValueAtTime(index === 0 ? 0.11 : 0.055, startAt + 3.1);
        envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + 4.3);
        oscillator.connect(envelope);
        envelope.connect(musicBus);
        oscillator.start(startAt);
        oscillator.stop(startAt + 4.35);
      });
    };

    const scheduleAhead = () => {
      while (nextChordAt < ctx.currentTime + 1) {
        scheduleChord(GAME_MUSIC_CHORDS[chordIndex], nextChordAt);
        nextChordAt += 4;
        chordIndex = (chordIndex + 1) % GAME_MUSIC_CHORDS.length;
      }
    };

    scheduleAhead();
    const scheduler = window.setInterval(scheduleAhead, 300);
    return () => {
      window.clearInterval(scheduler);
      musicBus.gain.cancelScheduledValues(ctx.currentTime);
      musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      window.setTimeout(() => {
        musicBus.disconnect();
        lowPass.disconnect();
        delay.disconnect();
        feedback.disconnect();
        wet.disconnect();
      }, 700);
    };
  }, [activeGame, getAudioContext, soundEnabled]);

  const exitGame = () => {
    setActiveGame(null);
    setEligibilityError(null);
    setCurrentSessionId(null);
    setShowVictoryModal(false);
    setShowLossModal(false);
    if (publicGameSlug) router.replace('/customer/active-games');
  };

  if (publicGameSlug && activeGamesQuery.isLoading) {
    return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" /></div>;
  }

  if (publicGameSlug && (activeGamesQuery.isError || !activeGames.some((game) => game.slug === publicGameSlug))) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p role="alert" className="max-w-md text-sm font-bold text-stone-600">
          This game is unavailable. It may be inactive, outside its active dates, or the business has not activated participation yet.
        </p>
        <button type="button" onClick={() => router.replace('/customer/active-games')} className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-white">
          Back to Active Games
        </button>
      </div>
    );
  }

  if (publicGameSlug && !activeGame) {
    return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" /></div>;
  }

  if (!activeGame) {
    return (
      <>
        <AnimatePresence>
          {selectedIntroGame && (
            <GameOnboardingWizard
              game={selectedIntroGame}
              onConfirm={() => {
                handleSelectGame(selectedIntroGame);
                setSelectedIntroGame(null);
              }}
              onCancel={() => setSelectedIntroGame(null)}
            />
          )}
        </AnimatePresence>
        <div className="space-y-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 bg-white border border-[#eee] rounded-3xl p-6 shadow-sm text-left">
            <div className="space-y-1">
              <h1 className="text-2xl font-display font-bold text-[#1a1a1a]">Active Games</h1>
              <p className="text-[#888] text-sm">
                Choose a game and follow its on-screen instructions. For Business-led games, select a participating business when prompted. If you win, use the reward button to claim it and open its link.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search campaigns..."
                  className="pl-10 pr-4 py-2.5 bg-[#fafaf9] border border-[#eee] rounded-xl text-sm w-full md:w-64 focus:outline-none focus:border-[#f97316] transition-colors"
                />
                <svg className="w-4 h-4 text-[#888] absolute left-4 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
            </div>
          </div>
          <div className="space-y-8 text-left">
            <section>
              <div className="flex items-center gap-2 mb-4">
                <Zap className="w-5 h-5 text-[#f97316]" />
                <h2 className="text-lg font-display font-bold text-[#1a1a1a]">Available Games</h2>
              </div>
              {activeGamesQuery.isLoading ? (
                <div className="flex items-center justify-center rounded-3xl border border-[#eee] bg-white p-12">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-orange-500 border-t-transparent" />
                </div>
              ) : activeGamesQuery.isError ? (
                <div role="alert" className="rounded-3xl border border-red-100 bg-white p-8 text-center text-sm text-red-600">
                  Could not load active games. Please try again later.
                </div>
              ) : activeGames.length > 0 ? (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {activeGames.map((game) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => router.push(`/customer/active-games?game=${encodeURIComponent(game.slug)}`)}
                      className="group flex h-full flex-col rounded-3xl border border-[#eee] bg-white p-6 text-left shadow-sm transition-all hover:border-[#f97316] hover:shadow-md"
                    >
                      <div className="mb-4 flex w-full items-start justify-between">
                        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-50 transition-colors group-hover:bg-[#f97316]">
                          <Gamepad2 className="h-6 w-6 text-[#f97316] transition-colors group-hover:text-white" />
                        </div>
                        <span className="rounded-full bg-stone-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#888]">
                          {game.ledBy}-led
                        </span>
                      </div>
                      <h3 className="mb-1 w-full truncate text-xl font-display font-bold text-[#1a1a1a]">{game.name}</h3>
                      <p className="mb-6 line-clamp-2 w-full flex-grow text-sm text-[#888]">
                        {game.description || 'Play for a chance to win a reward.'}
                      </p>
                      <div className="flex w-full items-center justify-between border-t border-[#eee] pt-4">
                        <div className="flex items-center gap-2">
                          <Gift className="h-4 w-4 text-[#f97316]" />
                          <span className="text-xs font-bold uppercase tracking-widest text-[#f97316]">{game.boxCount} Boxes</span>
                        </div>
                        <span className="flex items-center gap-1 text-[#888] transition-colors group-hover:text-[#f97316]">
                          <span className="text-xs font-bold uppercase tracking-wider">Play Now</span>
                          <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                      {game.ledBy === 'Business' && (
                        <span className="mt-3 text-left text-[10px] font-semibold text-stone-400">
                          {game.businesses.length} participating {game.businesses.length === 1 ? 'business' : 'businesses'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ) : ACTIVE_CAMPAIGNS.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-dashed border-[#eee] text-center">
                  <Gamepad2 className="w-12 h-12 text-[#ccc] mb-3" />
                  <h3 className="text-lg font-bold text-[#888] mb-1">No active games</h3>
                  <p className="text-sm text-[#aaa]">There are no published games available to play right now. Check back later!</p>
                </div>
              ) : null}
            </section>
            {ACTIVE_CAMPAIGNS.length > 0 && (
              <section>
                <div className="mb-4 flex items-center gap-2">
                  <Gift className="h-5 w-5 text-[#f97316]" />
                  <h2 className="text-lg font-display font-bold text-[#1a1a1a]">Reward Campaigns</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {ACTIVE_CAMPAIGNS.map(game => {
                    const Icon = THEMES[game.theme as keyof typeof THEMES]?.icon || Store;
                    return (
                      <div
                        key={game.id}
                        onClick={() => setSelectedIntroGame(game)}
                        className="bg-white rounded-3xl border border-[#eee] p-6 shadow-sm hover:border-[#f97316] hover:shadow-md transition-all cursor-pointer group flex flex-col h-full"
                      >
                        <div className="flex items-start justify-between mb-4">
                          <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center group-hover:bg-[#f97316] transition-colors overflow-hidden">
                            {(game.metadata?.thumbnailUrl || game.imageUrl || game.logo) ? (
                              <img src={game.metadata?.thumbnailUrl || game.imageUrl || game.logo} alt={game.businessName} className="w-full h-full object-cover" />
                            ) : (
                              <Icon className="w-6 h-6 text-[#f97316] group-hover:text-white transition-colors" />
                            )}
                          </div>
                          <span className="bg-stone-100 text-[#888] text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                            {game.businessCategory}
                          </span>
                        </div>
                        <h3 className="text-xl font-display font-bold text-[#1a1a1a] mb-1 truncate">{game.name || game.businessName}</h3>
                        <p className="text-[10px] font-bold text-[#f97316] uppercase tracking-wider mb-2 truncate">{game.businessName}</p>
                        <p className="text-sm text-[#888] mb-6 flex-grow line-clamp-2">{game.description}</p>

                        <div className="flex items-center justify-between pt-4 border-t border-[#eee]">
                          <div className="flex items-center gap-2">
                            <Gift className="w-4 h-4 text-[#f97316]" />
                            <span className="text-xs font-bold text-[#f97316] uppercase tracking-widest">{game.boxCount} Boxes</span>
                          </div>
                          <div className="flex items-center gap-1 text-[#888] group-hover:text-[#f97316] transition-colors">
                            <span className="text-xs font-bold uppercase tracking-wider">Play Now</span>
                            <ArrowRight className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      </>
    );
  }

  const currentTheme = THEMES[categoryTheme as keyof typeof THEMES];

  return (
    <div className="min-h-screen text-stone-900 flex flex-col font-sans overflow-hidden relative selection:bg-orange-300/30">
      {/* ── IMMERSIVE VIBRANT BACKGROUND ── */}
      <div className="absolute inset-0 z-0 bg-gradient-to-br from-orange-50 via-white to-orange-100" />
      <div
        className="absolute inset-0 z-0 bg-cover bg-center mix-blend-soft-light opacity-60 transition-opacity duration-1000"
        style={{ backgroundImage: `url(${activeGame.imageUrl || currentTheme?.bgImage})` }}
      />
      <div className="absolute inset-0 z-0 bg-gradient-to-t from-white via-white/80 to-white/40 pointer-events-none" />
      <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'60\' height=\'60\' viewBox=\'0 0 60 60\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'none\' fill-rule=\'evenodd\'%3E%3Cg fill=\'%23f97316\' fill-opacity=\'1\'%3E%3Cpath d=\'M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z\'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")' }} />

      {/* ── HEADER — Sleek Glassmorphic Light ── */}
      <header className="relative z-10 flex items-center justify-between px-4 md:px-6 py-3 bg-white/70 backdrop-blur-xl border-b border-orange-100/50 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={exitGame}
            className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-stone-600 hover:bg-orange-100 hover:text-orange-600 transition-all flex-shrink-0"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 md:w-11 md:h-11 rounded-full bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0 border border-white overflow-hidden">
              {(activeGame.metadata?.thumbnailUrl || activeGame.imageUrl || activeGame.logo) ? (
                <img src={activeGame.metadata?.thumbnailUrl || activeGame.imageUrl || activeGame.logo} alt={activeGame.businessName} className="w-full h-full object-cover" />
              ) : currentTheme?.icon ? (
                React.createElement(currentTheme.icon, { className: "text-white", size: 18 })
              ) : (
                <Store className="text-white" size={18} />
              )}
            </div>
            <div>
              <h1 className="text-sm md:text-lg font-black tracking-wider text-stone-900 uppercase leading-tight">
                {activeGame.businessName}
              </h1>
              <div className="flex items-center gap-0.5 mt-0.5">
                {[1, 2, 3, 4, 5].map(i => <Star key={i} size={10} className="fill-orange-400 text-orange-400" />)}
                <span className="text-[10px] text-stone-500 ml-1.5 font-medium hidden sm:inline">{activeGame.description}</span>
              </div>
            </div>
          </div>
        </div>
        <button onClick={() => setSoundEnabled(!soundEnabled)} className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-stone-600 hover:bg-orange-100 hover:text-orange-600 transition-all">
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </header>

      {activeGame.ledBy === 'Business' && !hasGameSession && (
        <section className="relative z-10 mx-4 mt-4 flex flex-col gap-3 rounded-2xl border border-orange-200 bg-white/90 p-4 shadow-sm sm:flex-row sm:items-end">
          <label className="flex-1">
            <span className="mb-2 block text-xs font-black uppercase tracking-wider text-stone-500">Choose a participating business</span>
            <select
              value={selectedBusinessId}
              onChange={(event) => setSelectedBusinessId(event.target.value)}
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-3 text-sm font-semibold text-stone-700"
            >
              <option value="">Select a business</option>
              {activeGame.businesses?.map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}{business.cities[0] ? ` · ${business.cities[0]}` : ''}
                </option>
              ))}
            </select>
          </label>
          {activeGameEligibility.data?.limits?.weekly && (
            <p className="text-xs font-semibold text-stone-500">
              Weekly plays: {activeGameEligibility.data.limits.weekly.used}/{activeGameEligibility.data.limits.weekly.max}
            </p>
          )}
          <button
            type="button"
            onClick={startActiveGame}
            disabled={!selectedBusinessId || playGame.isPending || recordBusinessGameLink.isPending || activeGameEligibility.isLoading || activeGameEligibility.data?.eligible === false}
            className="rounded-xl bg-orange-500 px-5 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {recordBusinessGameLink.isPending
              ? 'Verifying business…'
              : playGame.isPending
              ? 'Starting…'
              : activeGameEligibility.data?.eligible === false
                ? 'Weekly limit reached'
                : 'Start game'}
          </button>
        </section>
      )}

      {activeGame.gameId && activeGame.ledBy === 'Platform' && !hasGameSession && (
        <section className="relative z-10 mx-4 mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl border border-orange-200 bg-white/90 p-4 shadow-sm sm:flex-row">
          {activeGameEligibility.data?.limits?.weekly && (
            <p className="text-xs font-semibold text-stone-500">
              Weekly plays: {activeGameEligibility.data.limits.weekly.used}/{activeGameEligibility.data.limits.weekly.max}
            </p>
          )}
          <button
            type="button"
            onClick={startActiveGame}
            disabled={playGame.isPending || activeGameEligibility.isLoading || activeGameEligibility.data?.eligible === false}
            className="rounded-xl bg-orange-500 px-8 py-3 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {playGame.isPending
              ? 'Starting…'
              : activeGameEligibility.data?.eligible === false
                ? 'Weekly limit reached'
                : 'Start ball drop'}
          </button>
        </section>
      )}

      {/* ── ACTION BAR — Vivid CTA Light ── */}
      <div className="relative z-10 flex items-center justify-between px-4 md:px-8 py-2.5 bg-gradient-to-r from-orange-100/80 via-amber-100/60 to-orange-100/80 border-b border-orange-200/50 backdrop-blur-md">
        <h2 className="text-xs md:text-sm font-black text-orange-900 tracking-[0.2em] uppercase">
          🎰 Win Amazing Rewards
        </h2>
        <button
          onClick={requestDrop}
          disabled={plinkoState !== 'sweeping' || !hasGameSession || playGame.isPending || dropBall.isPending || !!dropOutcome || !!eligibilityError}
          className={`relative group px-5 md:px-8 py-2 md:py-2.5 rounded-full font-black text-sm md:text-base tracking-wider transition-all duration-300 ${plinkoState === 'sweeping' && hasGameSession && !playGame.isPending && !dropBall.isPending && !dropOutcome && !eligibilityError
              ? 'bg-gradient-to-r from-orange-500 via-red-500 to-orange-500 text-white shadow-[0_4px_20px_rgba(249,115,22,0.4)] cursor-pointer hover:scale-105 active:scale-95 hover:shadow-[0_6px_25px_rgba(249,115,22,0.5)]'
              : 'bg-stone-200 text-stone-400 shadow-none cursor-not-allowed'
            }`}
          style={{ textShadow: plinkoState === 'sweeping' ? '0 1px 2px rgba(0,0,0,0.2)' : 'none' }}
        >
          {plinkoState === 'sweeping' && (
            <div className="absolute inset-0 rounded-full border-2 border-orange-300/40 animate-ping pointer-events-none" />
          )}
          {dropBall.isPending ? 'RESOLVING...' : 'STOP COIN!'}
        </button>
      </div>
      {dropError && (
        <p role="alert" className="relative z-10 mx-4 mt-2 rounded-lg bg-red-50 px-3 py-2 text-center text-xs font-semibold text-red-700">
          {dropError}
        </p>
      )}

      {/* ── GAME AREA ── */}
      <div className="flex-1 relative z-10 flex flex-col md:flex-row px-2 md:px-4 py-3 md:py-4 gap-3 md:gap-4 min-h-[550px] md:min-h-[600px] lg:min-h-[700px]">
        {/* Rewards FAB */}
        <div className="fixed bottom-24 left-4 md:bottom-auto md:left-auto md:relative z-[60] md:z-50">
          <button
            onClick={() => setShowRewards(!showRewards)}
            className="absolute top-0 left-0 bg-gradient-to-br from-orange-400 to-red-500 w-12 h-12 md:w-14 md:h-14 rounded-full flex items-center justify-center shadow-lg shadow-orange-500/30 border border-white/50 hover:scale-110 active:scale-95 transition-all"
          >
            <Gift size={22} className="text-white" />
          </button>
          <AnimatePresence>
            {showRewards && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute bottom-14 md:bottom-auto md:top-16 left-0 w-[250px] md:w-[270px] flex flex-col origin-bottom-left md:origin-top-left"
              >
                <div className="bg-white/95 backdrop-blur-xl border border-orange-100 rounded-2xl overflow-hidden shadow-2xl shadow-orange-900/10">
                  <div className="bg-gradient-to-r from-orange-500 to-red-500 px-4 py-2.5">
                    <span className="text-white text-[11px] font-black tracking-widest uppercase">🎁 Possible Rewards</span>
                  </div>
                  <div className="p-2.5 max-h-[350px] overflow-y-auto space-y-1.5 custom-scrollbar">
                    {activeGame.prizes.map((p, i) => (
                      <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl bg-stone-50 hover:bg-orange-50 transition-colors group cursor-default border border-stone-100 hover:border-orange-200">
                        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center shadow-sm flex-shrink-0">
                          <Gift size={16} className="text-white" />
                        </div>
                        <div className="flex-1 min-w-0 text-left">
                          <h4 className="text-stone-800 font-bold text-xs truncate leading-tight">{p.title}</h4>
                          <p className="text-[9px] text-orange-500 font-bold uppercase tracking-wider truncate">{p.value}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* GAME BOARD */}
        <div className="flex-1 relative flex flex-col justify-center items-center">
          {playGame.isPending ? (
            <div className="text-center p-12 bg-white/80 backdrop-blur-md rounded-3xl border border-orange-100 shadow-xl max-w-md w-full">
              <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-black text-stone-900 uppercase tracking-widest">Validating Ticket...</h3>
              <p className="text-stone-500 text-xs mt-1">Starting a secure game session...</p>
            </div>
          ) : eligibilityError ? (
            <div className="text-center p-8 md:p-12 bg-white/95 backdrop-blur-xl rounded-3xl border border-red-100 shadow-2xl max-w-md w-full">
              <div className="w-16 h-16 bg-red-100 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                <Clock size={32} />
              </div>
              <h3 className="text-xl font-black text-stone-900 uppercase tracking-widest mb-3">
                {/limit reached/i.test(eligibilityError) ? 'Weekly Play Limit Reached' : 'Unable to Start Game'}
              </h3>
              <p className="text-stone-600 text-sm leading-relaxed mb-6">
                {eligibilityError}
              </p>
              <button
                onClick={exitGame}
                className="w-full py-4 bg-stone-900 hover:bg-stone-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl active:scale-[0.98] transition-all"
              >
                Back to Active Games
              </button>
            </div>
          ) : (
            <ArcadePlinkoBoard
              activeGame={activeGame}
              onLanded={handlePlinkoLanded}
              playSound={playSound}
              dropTrigger={dropTrigger}
              targetBoxIndex={dropTargetIndex}
              physicsConfig={physicsConfig}
              onStateChange={setPlinkoState}
            />
          )}
        </div>

        {/* Live Winners — Desktop sidebar */}
        <div className="hidden lg:flex w-[210px] flex-col relative">
          <div className="bg-white/90 backdrop-blur-xl border border-orange-100 rounded-2xl overflow-hidden shadow-2xl shadow-orange-900/10 flex-1 flex flex-col">
            <div className="bg-gradient-to-r from-emerald-400 to-teal-500 px-4 py-2.5">
              <span className="text-white text-[11px] font-black tracking-widest uppercase">🏆 Live Winners</span>
            </div>
            <div className="p-2.5 space-y-2 flex-1 overflow-hidden">
              <AnimatePresence>
                {activityFeed.map((winner, i) => (
                  <motion.div key={i + winner.name} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.08 }}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-stone-50 border border-stone-100"
                  >
                    <img src={winner.avatar} alt="Avatar" className="w-7 h-7 rounded-full border border-stone-200 object-cover" />
                    <div className="flex-1 min-w-0 text-left">
                      <h4 className="text-stone-800 font-bold text-[11px]">{winner.name}</h4>
                      <p className="text-orange-500 text-[9px] font-bold truncate">{winner.won}</p>
                      <p className="text-[7px] text-stone-400 uppercase font-bold">{winner.time}</p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {activityFeed.length === 0 && (
                <p className="text-[9px] text-stone-400 text-center py-6 font-bold uppercase tracking-wider">No recent winners</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── FOOTER — Minimal ── */}
      <footer className="relative z-10 bg-white/60 backdrop-blur-sm border-t border-orange-200/50 px-4 md:px-8 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Gift className="text-orange-500" size={16} />
            <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">Every Drop Wins</span>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <BadgeCheck className="text-emerald-500" size={16} />
            <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider">Fair & Verified</span>
          </div>
        </div>
      </footer>
      <AnimatePresence>
        {showVictoryModal && wonPrize && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.8, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-xl bg-white border border-stone-200 rounded-[2rem] md:rounded-[2.5rem] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.15)] flex flex-col md:flex-row max-h-[90vh] md:max-h-none overflow-y-auto md:overflow-visible custom-scrollbar"
            >
              {/* Left Side: Visual Celebration (Orange Gradient) */}
              <div className="md:w-5/12 relative min-h-[160px] md:min-h-[200px] bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center p-6 md:p-8">
                <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,white_0%,transparent_70%)]" />

                {/* Reward Image with Glow */}
                <motion.div
                  initial={{ rotate: -15, scale: 0 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ delay: 0.3, type: "spring" }}
                  className="relative z-10 w-32 md:w-full aspect-square rounded-2xl md:rounded-3xl overflow-hidden shadow-xl border-4 border-white/40"
                >
                  <img
                    src={wonPrize.image || PRIZE_IMAGES.exclusive}
                    alt={wonPrize.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                  <div className="absolute bottom-2 md:bottom-4 left-2 md:left-4 right-2 md:right-4 text-left">
                    <span className={`px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[8px] md:text-[10px] font-black uppercase tracking-widest ${wonPrize.rarity === 'legendary' ? 'bg-white text-orange-600' :
                        wonPrize.rarity === 'epic' ? 'bg-stone-900 text-white' :
                          'bg-orange-100 text-orange-700'
                      }`}>
                      {wonPrize.rarity}
                    </span>
                  </div>
                </motion.div>

                {/* Animated Light Orbs */}
                <motion.div
                  animate={{
                    scale: [1, 1.2, 1],
                    opacity: [0.1, 0.3, 0.1],
                  }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="absolute top-10 left-10 w-20 h-20 bg-white blur-[40px] rounded-full pointer-events-none"
                />
              </div>

              {/* Right Side: Info & Actions */}
              <div className="md:w-7/12 p-6 md:p-10 flex flex-col h-full bg-white">
                <div className="mb-4 md:mb-6">
                  <span className="text-orange-500 text-[8px] md:text-[10px] font-black uppercase tracking-[0.3em] block mb-1">Congratulations!</span>
                  <h2 className="text-2xl md:text-3xl font-black text-stone-900 leading-tight mb-1 uppercase italic tracking-tighter">
                    {wonPrize.title}
                  </h2>
                  <div className="flex items-center gap-2 mb-2 md:mb-4">
                    <span className="text-xl md:text-2xl font-black text-orange-600">{wonPrize.value}</span>
                    <span className="text-stone-300 px-1">|</span>
                    <span className="text-[10px] md:text-xs font-bold text-stone-400 uppercase tracking-widest">{activeGame.businessName}</span>
                  </div>
                </div>

                {/* Reward Details Section */}
                <div className="space-y-3 md:space-y-4 mb-6 md:mb-8">
                  <div className="space-y-1">
                    <span className="text-[8px] md:text-[10px] font-black text-stone-300 uppercase tracking-widest">What you won</span>
                    <p className="text-stone-600 text-xs md:text-sm font-medium leading-relaxed">{wonPrize.details}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-stone-100">
                    <div className="space-y-1">
                      <span className="text-[8px] md:text-[10px] font-black text-stone-300 uppercase tracking-widest">Valid Until</span>
                      <div className="flex items-center gap-1.5 text-orange-600">
                        <Clock size={12} />
                        <span className="text-[10px] md:text-xs font-bold">{wonPrize.expiryDate}</span>
                      </div>
                    </div>
                    <div className="space-y-1 text-right">
                      <span className="text-[8px] md:text-[10px] font-black text-stone-300 uppercase tracking-widest">Terms & Conditions</span>
                      <p className="text-[8px] md:text-[9px] text-stone-400 leading-tight">{wonPrize.terms}</p>
                    </div>
                  </div>
                </div>

                {/* Buttons Grid */}
                <div className="grid grid-cols-2 gap-2 md:gap-3 mt-auto">
                  {/* Primary Action */}
                  {rewardActionError && (
                    <p className="col-span-2 text-center text-xs font-medium text-red-600">{rewardActionError}</p>
                  )}
                  {!wonPrize.actionUrl && (
                    <p className="col-span-2 text-center text-xs font-medium text-stone-500">
                      This reward has no action link configured. You can save it and contact the game administrator.
                    </p>
                  )}
                  <button
                    onClick={() => {
                      const targetSessionId = currentSessionId || sessionId;
                      setRewardActionError(null);
                      if (!targetSessionId || !wonPrize.actionUrl) {
                        setRewardActionError('This reward cannot be opened because its action link is unavailable.');
                        return;
                      }
                      claimMutation.mutate(
                        { sessionId: targetSessionId },
                        {
                          onSuccess: (claimed: any) => {
                            if (!claimed?.id) {
                              setRewardActionError('The reward was claimed but could not be opened. Find it in My Rewards.');
                              return;
                            }
                            redeemMutation.mutate(
                              { rewardId: claimed.id },
                              {
                                onSuccess: (redeemed: any) => {
                                  if (typeof redeemed?.actionUrl === 'string') {
                                    window.location.assign(redeemed.actionUrl);
                                  } else {
                                    setRewardActionError('This reward has no valid action link configured.');
                                  }
                                },
                                onError: (reason: any) => setRewardActionError(
                                  reason?.response?.data?.message
                                    ?? reason?.response?.data?.error?.message
                                    ?? 'Could not redeem this reward. You can find it in My Rewards.',
                                ),
                              },
                            );
                          },
                          onError: (reason: any) => setRewardActionError(
                            reason?.response?.data?.message
                              ?? reason?.response?.data?.error?.message
                              ?? 'Failed to claim this reward.',
                          ),
                        },
                      );
                    }}
                    disabled={claimMutation.isPending || redeemMutation.isPending || !wonPrize.actionUrl}
                    className="col-span-2 py-3.5 md:py-4 bg-orange-500 hover:bg-orange-600 text-white py-5 rounded-2xl font-black text-white text-xs md:text-sm uppercase tracking-widest shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {claimMutation.isPending || redeemMutation.isPending ? 'Opening reward...' : wonPrize.ctaLabel || 'Get Now'}
                  </button>

                  {/* Secondary Actions */}
                  <button
                    onClick={() => {
                      if (!currentSessionId && !sessionId) return;
                      const targetSessionId = (currentSessionId || sessionId)!;
                      claimMutation.mutate(
                        { sessionId: targetSessionId },
                        {
                          onSuccess: () => {
                            alert('Reward saved to your rewards!');
                            resetGame();
                          },
                          onError: (err: any) => {
                            const errMsg = err?.response?.data?.message || 'Failed to save reward.';
                            alert(errMsg);
                          }
                        }
                      );
                    }}
                    disabled={claimMutation.isPending}
                    className="flex items-center justify-center gap-2 py-2.5 md:py-3 bg-stone-50 border border-stone-200 rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black text-stone-600 uppercase tracking-widest hover:bg-stone-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Star size={12} className="fill-orange-400 text-orange-400" />
                    {claimMutation.isPending ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    onClick={() => {
                      alert('Sharing link copied!');
                    }}
                    className="flex items-center justify-center gap-2 py-2.5 md:py-3 bg-stone-50 border border-stone-200 rounded-xl md:rounded-2xl text-[9px] md:text-[10px] font-black text-stone-600 uppercase tracking-widest hover:bg-stone-100 transition-all"
                  >
                    <Zap size={12} className="text-orange-500" />
                    Share
                  </button>

                  <button
                    onClick={resetGame}
                    className="col-span-2 mt-1 md:mt-2 text-[9px] md:text-[10px] font-black text-stone-400 uppercase tracking-[0.2em] hover:text-orange-500 transition-colors py-2"
                  >
                    Return to Game
                  </button>
                </div>
              </div>

              {/* Close Button */}
              <button
                onClick={resetGame}
                className="absolute top-4 right-4 md:top-6 md:right-6 w-8 h-8 md:w-10 md:h-10 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-500 hover:bg-orange-500 hover:text-white transition-all z-[3010]"
              >
                <X size={16} />
              </button>
            </motion.div>
          </motion.div>
        )}
        {showLossModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[3000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-md" />
            <motion.div
              initial={{ scale: 0.8, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-md bg-white border border-stone-200 rounded-[2rem] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.15)] flex flex-col p-8 text-center"
            >
              <div className="w-20 h-20 bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-orange-500/25">
                <RotateCcw size={36} className="text-white" />
              </div>

              <span className="text-orange-500 text-[10px] font-black uppercase tracking-[0.3em] block mb-2">Unlucky Drop!</span>
              <h2 className="text-2xl md:text-3xl font-black text-stone-900 leading-tight mb-3 uppercase italic tracking-tighter">
                {lossLabel}
              </h2>
              <p className="text-stone-500 text-sm leading-relaxed mb-8 max-w-xs mx-auto">
                No prize in this box, but don't give up! You can try again to find the winning surprise.
              </p>

              <div className="space-y-3">
                <button
                  onClick={resetGame}
                  className="w-full py-4 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all"
                >
                  Try Again
                </button>
                <button
                  onClick={exitGame}
                  className="w-full py-4 bg-stone-50 border border-stone-200 text-stone-600 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-stone-100 transition-all"
                >
                  Quit Game
                </button>
              </div>

              {/* Close Button */}
              <button
                onClick={exitGame}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-500 hover:bg-orange-500 hover:text-white transition-all z-[3010]"
              >
                <X size={16} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ArcadeGamesPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ArcadeGamesPageContent />
    </Suspense>
  );
}
