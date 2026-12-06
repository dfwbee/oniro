import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Check,
  Play,
  RotateCcw,
  Settings,
  Shuffle,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { CATEGORIES, DEFAULT_WORD_BANK } from '../data/wordBank';
import { CategoryId, GameMode } from '../types/game';
import { InfoModalType } from './InfoModals';

interface LandingPageProps {
  onStartPlaying: (presetMode?: GameMode) => void;
  onOpenWordBank: () => void;
  onOpenStats: () => void;
  onOpenInfo: (modal: InfoModalType) => void;
  onOpenSettings: () => void;
  wordCount: number;
}

interface HeroDeckSample {
  word: string;
  hint: string;
  category: string;
}

const HERO_DECK_SAMPLES: HeroDeckSample[] = [
  { word: 'Ewa Agoyin', hint: 'Nigerian food', category: 'Naija Food' },
  { word: 'Enioluwa', hint: 'Nigerian lifestyle influencer', category: 'Influencers' },
  { word: 'Ojude Oba', hint: 'Annual festival in Ijebu-Ode', category: 'Festivals' },
  { word: 'OPay', hint: 'Nigerian fintech app', category: 'Nigerian Brands' },
  { word: 'Peter Obi', hint: 'Nigerian politician', category: 'Politicians' },
  { word: 'Wizkid', hint: 'Nigerian musician', category: 'Afrobeats' },
  { word: 'Danfo', hint: 'Public transportation', category: 'Everyday Naija' },
];

const DEMO_NAMES = ['Tunde', 'Amaka', 'Chidi', 'Zainab'];

interface MiniScenario {
  id: string;
  title: string;
  secretWord: string;
  oniroIndex: number;
  explanation: string;
  clues: Array<{
    name: string;
    clue: string;
  }>;
}

const MINI_SCENARIOS: MiniScenario[] = [
  {
    id: 'suya',
    title: 'Night Cravings',
    secretWord: 'Suya',
    oniroIndex: 2,
    explanation: 'Chidi only had the hint "Nigerian street food" and guessed fried dough instead of smoky peppered beef.',
    clues: [
      { name: 'Tunde', clue: 'Newspaper wrap, extra yaji pepper, sliced onions.' },
      { name: 'Amaka', clue: 'Best after 9 PM by the junction aboki grill.' },
      { name: 'Chidi', clue: 'Golden brown, soft inside, best bought in a nylon.' },
      { name: 'Zainab', clue: 'Skewered beef with roasted groundnut spice.' },
    ],
  },
  {
    id: 'ojude_oba',
    title: 'Festival Fever',
    secretWord: 'Ojude Oba',
    oniroIndex: 1,
    explanation: 'Amaka bluffed about a December concert instead of the iconic Ijebu-Ode horse-riding and regalia parade.',
    clues: [
      { name: 'Tunde', clue: 'Coordinated family lace, horses, and royal homage.' },
      { name: 'Amaka', clue: 'Late night concert stage with Afrobeats DJs at Eko Hotel.' },
      { name: 'Chidi', clue: 'Two days after Eid in Ijebu-Ode with serious steeze.' },
      { name: 'Zainab', clue: 'Regbegbe age grades competing for best dressed.' },
    ],
  },
  {
    id: 'opay',
    title: 'Transfer Alert',
    secretWord: 'OPay',
    oniroIndex: 3,
    explanation: 'Zainab talked about yellow buses instead of the green fintech app everybody uses when bank networks hang.',
    clues: [
      { name: 'Tunde', clue: 'Saves you when traditional bank transfer hangs at checkout.' },
      { name: 'Amaka', clue: 'Every POS vendor around the corner uses their terminal.' },
      { name: 'Chidi', clue: 'Zero-wahala instant alert on your phone.' },
      { name: 'Zainab', clue: 'Conductor shouting "enter with your change!"' },
    ],
  },
];

const GAME_MODES: Array<{
  id: GameMode;
  num: string;
  title: string;
  tagline: string;
  desc: string;
  meta: string;
}> = [
  {
    id: 'classic',
    num: '01',
    title: 'Classic Oniro',
    tagline: 'One liar in the circle',
    desc: 'Most players get the exact Nigerian word. The Oniro only gets a broad hint—or no hint at all if the host turns hints off.',
    meta: '3–30 Players · Final Guess Rule',
  },
  {
    id: 'double_wahala',
    num: '02',
    title: 'Double Wahala',
    tagline: 'Multiple imposters, double heat',
    desc: 'Two or more Oniros enter the circle together. Keep them blind to each other for chaos or let them know their partner.',
    meta: '4–30 Players · 2+ Oniros',
  },
  {
    id: 'who_be_that',
    num: '03',
    title: 'Who Be That?',
    tagline: 'Same table, slightly different word',
    desc: 'Most players receive Jollof Rice while one player receives Fried Rice. Clues sound close until details expose the odd card.',
    meta: '3–30 Players · Paired Naija Words',
  },
  {
    id: 'family_wahala',
    num: '04',
    title: 'Family Wahala',
    tagline: 'Nigerian household chaos',
    desc: 'Strict Nigerian parents, 6 AM family WhatsApp broadcasts, African aunties, Christmas rice, traditional weddings & family meetings.',
    meta: '3–30 Players · Family Pack',
  },
  {
    id: 'na_who_sabi',
    num: '05',
    title: 'Na Who Sabi?',
    tagline: 'Timed Nigerian trivia showdown',
    desc: 'Answer fast Nigerian trivia questions on Afrobeats, geography, Pidgin and pop culture before the countdown hits zero.',
    meta: '2–30 Players · Trivia Countdown',
  },
];

const HOW_STEPS = [
  {
    num: '01',
    title: 'Pick your setup',
    desc: 'Pass one phone around the circle or open an Online Room with a room code. Choose 3, 5, or 6 minute rounds.',
  },
  {
    num: '02',
    title: 'Hold your card',
    desc: 'Hold your named card to peek privately. Once picked, the pass button appears so nobody misses a turn.',
  },
  {
    num: '03',
    title: 'Talk and bluff',
    desc: 'Drop clues freely in conversation. Sound like you know the word—without giving it away to the Oniro.',
  },
  {
    num: '04',
    title: 'Spot the twist',
    desc: 'Watch faces closely—on surprise rounds, the game can secretly make everybody the Oniro without telling anyone.',
  },
  {
    num: '05',
    title: 'Vote and win',
    desc: 'End early to vote anytime. A caught Oniro still gets one final guess to steal the win from the squad.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onStartPlaying,
  onOpenWordBank,
  onOpenStats,
  onOpenInfo,
  onOpenSettings,
  wordCount,
}) => {
  const [sampleIdx, setSampleIdx] = useState(0);
  const [heroRoleView, setHeroRoleView] = useState<'squad' | 'oniro_hint' | 'oniro_no_hint'>('squad');
  const [heroNameIdx, setHeroNameIdx] = useState(0);
  const [heroHolding, setHeroHolding] = useState(false);

  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [revealedClues, setRevealedClues] = useState<number[]>([0, 1]);
  const [accusedIdx, setAccusedIdx] = useState<number | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [simPlayers, setSimPlayers] = useState(6);
  const [simHintOn, setSimHintOn] = useState(true);

  const [activeCategory, setActiveCategory] = useState<CategoryId>('influencers');

  const currentSample = HERO_DECK_SAMPLES[sampleIdx];
  const currentHeroName = DEMO_NAMES[heroNameIdx];
  const currentScenario = MINI_SCENARIOS[scenarioIdx];
  const categorySampleWords = useMemo(
    () => DEFAULT_WORD_BANK.filter((w) => w.category === activeCategory).slice(0, 4),
    [activeCategory]
  );

  const simImposterCount =
    selectedMode === 'double_wahala'
      ? Math.max(2, Math.min(3, Math.floor(simPlayers / 3)))
      : 1;
  const simSquadCount = Math.max(1, simPlayers - simImposterCount);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A09] text-[#F4EBDD] flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 bg-[#0A0A09]/92 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-2xl font-extrabold font-display tracking-tight text-[#F4EBDD] whitespace-nowrap shrink-0"
          >
            ONIRO
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#B6ABA0]">
            <button
              type="button"
              onClick={() => scrollToSection('live-preview')}
              className="hover:text-[#F4EBDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live Preview
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('modes')}
              className="hover:text-[#F4EBDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Game Modes
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('how-to-play')}
              className="hover:text-[#F4EBDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              How ONIRO Works
            </button>
            <button
              onClick={onOpenWordBank}
              className="hover:text-[#F4EBDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Word Bank
            </button>
            <button
              onClick={onOpenStats}
              className="hover:text-[#F4EBDD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Stats
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenSettings}
              className="min-h-[40px] px-3 rounded-xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27] transition-colors flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Audio settings"
            >
              <Settings className="w-4 h-4 text-[#E26D27]" />
              <span className="hidden sm:inline">Settings</span>
            </button>
            <button
              onClick={() => onStartPlaying()}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-sm hover:bg-[#F07E38] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Playing
            </button>
          </div>
        </div>

        {/* Mobile Quick-Jump Section Bar (always visible on phones) */}
        <div className="md:hidden border-t border-[#2B2825] bg-[#0A0A09]/95">
          <div className="px-4 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {[
              { id: 'live-preview', label: 'Live Preview' },
              { id: 'modes', label: 'Game Modes' },
              { id: 'how-to-play', label: 'How ONIRO Works' },
              { id: 'categories', label: 'Categories' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#141312] border border-[#2B2825] active:border-[#E26D27] text-xs font-bold text-[#F4EBDD] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenWordBank}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#B6ABA0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Word Bank
            </button>
            <button
              type="button"
              onClick={onOpenStats}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#B6ABA0] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Stats
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* HERO SECTION — HIGH-CONTRAST BLACK, CREAM & BURNT ORANGE */}
        <section className="adire-grid-bg border-b border-[#2B2825]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-20 lg:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
              {/* Left Editorial Typography */}
              <div className="lg:col-span-6">
                <p className="text-sm font-semibold text-[#E26D27] tracking-wide">
                  Nigerian Social Deduction · 3–30 Players
                </p>

                <h1 className="mt-4 text-6xl sm:text-7xl lg:text-8xl font-extrabold font-display tracking-tight text-[#F4EBDD] leading-[0.95]">
                  ONIRO.
                </h1>

                <p className="mt-5 text-2xl sm:text-3xl font-bold font-display text-[#E26D27] text-balance">
                  Everybody sabi. But who dey lie?
                </p>

                <p className="mt-4 text-base sm:text-lg text-[#B6ABA0] max-w-xl leading-relaxed">
                  Gather your people. Hold your card. Bluff without blinking. Play on one phone or spin up a live multiplayer room with {wordCount}+ Nigerian words.
                </p>

                <div className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                  <button
                    onClick={() => onStartPlaying()}
                    className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-base flex items-center justify-center gap-2.5 hover:bg-[#F07E38] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>START PLAYING</span>
                  </button>
                  <button
                    onClick={() => onOpenInfo('how_to_play')}
                    className="min-h-[54px] px-8 py-3.5 rounded-xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] font-semibold text-base flex items-center justify-center gap-2 hover:border-[#F4EBDD] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>HOW TO PLAY</span>
                  </button>
                </div>

                <div className="mt-8 pt-6 border-t border-[#2B2825] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-[#B6ABA0]">
                  <span className="text-[#F4EBDD] font-semibold">Pass the Phone or Play Online</span>
                  <span aria-hidden="true">·</span>
                  <span>Zero account required</span>
                  <span aria-hidden="true">·</span>
                  <span>No repeated words</span>
                </div>

                {/* Quick Hero Section Categories */}
                <div className="mt-6">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#B6ABA0] mb-2.5">
                    Jump Straight To
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'live-preview', label: 'Live Round Preview' },
                      { id: 'modes', label: 'Game Modes' },
                      { id: 'how-to-play', label: 'How ONIRO Works' },
                      { id: 'categories', label: 'Naija Categories' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => scrollToSection(item.id)}
                        className="min-h-[42px] px-3 py-2 rounded-xl bg-[#141312] border border-[#2B2825] hover:border-[#E26D27] hover:bg-[#1E1C1A] text-xs font-bold text-[#F4EBDD] flex items-center justify-between gap-1.5 text-left transition-colors cursor-pointer"
                      >
                        <span className="truncate">{item.label}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#E26D27] shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Interactive Stacked Cream & Burnt Orange Playing Card */}
              <div className="lg:col-span-6">
                <div className="relative max-w-md mx-auto">
                  {/* Stacked back deck cards for physical depth */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-0 translate-x-4 translate-y-4 rotate-3 rounded-3xl bg-[#E26D27]"
                  />
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute inset-0 -translate-x-3 translate-y-2 -rotate-2 rounded-3xl bg-[#141312] border border-[#2B2825]"
                  />

                  {/* Top Interactive 3D Card */}
                  <div className="relative z-10 perspective-1200">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label="Hold card to reveal secret word"
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture?.(e.pointerId);
                        setHeroHolding(true);
                      }}
                      onPointerUp={() => setHeroHolding(false)}
                      onPointerLeave={() => setHeroHolding(false)}
                      onPointerCancel={() => setHeroHolding(false)}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          setHeroHolding(true);
                        }
                      }}
                      onKeyUp={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          setHeroHolding(false);
                        }
                      }}
                      className={`relative w-full min-h-[360px] cursor-pointer select-none touch-none preserve-3d transition-transform duration-300 ease-out rounded-3xl ${
                        heroHolding ? 'rotate-y-180 scale-[1.01]' : 'hover:-translate-y-1'
                      }`}
                    >
                      {/* Front (Cream Unopened Card Face) */}
                      <div className="backface-hidden absolute inset-0 rounded-3xl bg-[#F4EBDD] text-[#0A0A09] p-7 sm:p-8 flex flex-col justify-between shadow-2xl">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm font-extrabold font-display tracking-tight">
                            ONIRO
                          </span>
                          <span className="text-xs font-bold text-[#B84F14]">
                            {currentSample.category}
                          </span>
                        </div>

                        <div className="text-center my-auto py-6">
                          <p className="text-xs font-bold uppercase tracking-widest text-[#5D564E]">
                            Player Card
                          </p>
                          <p className="mt-2 text-5xl font-extrabold font-display tracking-tight text-[#0A0A09]">
                            {currentHeroName}
                          </p>
                        </div>

                        <div className="pt-4 border-t border-[#0A0A09]/15 flex items-center justify-between">
                          <span className="text-xs sm:text-sm font-extrabold text-[#B84F14]">
                            Hold the card to reveal
                          </span>
                          <span className="text-xs font-medium text-[#5D564E]">
                            Release to hide
                          </span>
                        </div>
                      </div>

                      {/* Back (Revealed Face: Cream for Squad or Burnt Orange for Oniro) */}
                      <div
                        className={`backface-hidden rotate-y-180 absolute inset-0 rounded-3xl p-7 sm:p-8 flex flex-col justify-between shadow-2xl ${
                          heroRoleView === 'squad'
                            ? 'bg-[#F4EBDD] text-[#0A0A09]'
                            : 'bg-[#E26D27] text-[#0A0A09]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3 text-xs font-bold uppercase tracking-widest">
                          <span>{currentHeroName}</span>
                          <span>{heroRoleView === 'squad' ? 'You Sabi' : 'Oniro'}</span>
                        </div>

                        <div className="text-center my-auto py-6">
                          {heroRoleView === 'squad' ? (
                            <>
                              <p className="text-xs font-bold uppercase tracking-widest text-[#B84F14]">
                                Secret Word
                              </p>
                              <p className="mt-2 text-4xl sm:text-5xl font-extrabold font-display text-[#0A0A09]">
                                {currentSample.word}
                              </p>
                              <p className="mt-3 text-sm text-[#4A443C]">
                                Drop subtle clues. Expose who dey lie.
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-xs font-bold uppercase tracking-widest text-[#0A0A09]/75">
                                Your Role
                              </p>
                              <p className="mt-2 text-4xl font-extrabold font-display text-[#0A0A09]">
                                YOU BE ONIRO
                              </p>
                              {heroRoleView === 'oniro_hint' ? (
                                <div className="mt-4 inline-block px-4 py-2 rounded-xl bg-[#0A0A09] text-[#F4EBDD]">
                                  <span className="text-xs text-[#B6ABA0] mr-1.5">Hint:</span>
                                  <span className="text-sm font-bold text-[#E26D27]">
                                    {currentSample.hint}
                                  </span>
                                </div>
                              ) : (
                                <p className="mt-3 text-sm font-bold text-[#0A0A09]">
                                  No hint enabled — bluff with vibes!
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        <div className="pt-4 border-t border-[#0A0A09]/15 text-center">
                          <span className="text-xs font-bold opacity-75">
                            Release finger to hide card
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Minimal Deck Test Controls Below Card */}
                <div className="mt-8 max-w-md mx-auto flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#141312] border border-[#2B2825]">
                    {(
                      [
                        { id: 'squad', label: 'Squad' },
                        { id: 'oniro_hint', label: 'Oniro · Hint' },
                        { id: 'oniro_no_hint', label: 'Blind' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setHeroRoleView(opt.id)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          heroRoleView === opt.id
                            ? 'bg-[#E26D27] text-[#0A0A09]'
                            : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        setHeroNameIdx((i) => (i + 1) % DEMO_NAMES.length)
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer whitespace-nowrap"
                    >
                      {currentHeroName}
                    </button>
                    <button
                      onClick={() =>
                        setSampleIdx((i) => (i + 1) % HERO_DECK_SAMPLES.length)
                      }
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#F4EBDD] text-[#0A0A09] text-xs font-extrabold hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Shuffle className="w-3.5 h-3.5" />
                      <span>Next Card</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* INTERACTIVE MINI-GAME: SPOT WHO DEY LIE */}
        <section
          id="live-preview"
          className="scroll-mt-28 md:scroll-mt-20 border-b border-[#2B2825] bg-[#0F0E0D]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#E26D27]">
                  Live Round Preview
                </p>
                <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold font-display text-[#F4EBDD] text-balance">
                  Tap the clues. Catch who dey lie.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#141312] border border-[#2B2825] self-start">
                {MINI_SCENARIOS.map((sc, i) => (
                  <button
                    key={sc.id}
                    onClick={() => {
                      setScenarioIdx(i);
                      setRevealedClues([0, 1]);
                      setAccusedIdx(null);
                    }}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      scenarioIdx === i
                        ? 'bg-[#F4EBDD] text-[#0A0A09]'
                        : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                    }`}
                  >
                    {sc.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {currentScenario.clues.map((item, idx) => {
                const isRevealed = revealedClues.includes(idx) || accusedIdx !== null;
                const isOniro = idx === currentScenario.oniroIndex;
                const isAccused = accusedIdx === idx;
                const roundResolved = accusedIdx !== null;

                return (
                  <div
                    key={item.name}
                    className={`p-5 rounded-2xl border flex flex-col justify-between transition-all ${
                      roundResolved && isOniro
                        ? 'bg-[#E26D27] border-[#F07E38] text-[#0A0A09]'
                        : roundResolved && isAccused && !isOniro
                        ? 'bg-[#1E1C1A] border-[#787166] text-[#F4EBDD]'
                        : isRevealed
                        ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                        : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span
                          className={`font-mono-nums ${
                            roundResolved && isOniro
                              ? 'text-[#0A0A09]'
                              : isRevealed
                              ? 'text-[#B84F14]'
                              : 'text-[#E26D27]'
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        {roundResolved && isOniro && <span>ONIRO</span>}
                      </div>
                      <h3 className="mt-1.5 text-xl font-extrabold font-display">
                        {item.name}
                      </h3>

                      {isRevealed ? (
                        <p
                          className={`mt-3 text-sm leading-relaxed font-medium ${
                            roundResolved && isOniro
                              ? 'text-[#0A0A09]'
                              : 'text-[#2C2824]'
                          }`}
                        >
                          “{item.clue}”
                        </p>
                      ) : (
                        <button
                          onClick={() =>
                            setRevealedClues((prev) =>
                              prev.includes(idx) ? prev : [...prev, idx]
                            )
                          }
                          className="mt-3 w-full py-3 rounded-xl bg-[#0A0A09] border border-dashed border-[#2B2825] text-xs font-semibold text-[#B6ABA0] hover:text-[#F4EBDD] hover:border-[#E26D27] transition-colors cursor-pointer"
                        >
                          Reveal {item.name}'s clue
                        </button>
                      )}
                    </div>

                    <div
                      className={`mt-5 pt-4 border-t ${
                        isRevealed ? 'border-[#0A0A09]/15' : 'border-[#2B2825]'
                      }`}
                    >
                      <button
                        disabled={roundResolved}
                        onClick={() => {
                          setRevealedClues([0, 1, 2, 3]);
                          setAccusedIdx(idx);
                        }}
                        className={`w-full min-h-[40px] rounded-xl text-xs font-extrabold transition-colors cursor-pointer disabled:cursor-default ${
                          isAccused
                            ? 'bg-[#0A0A09] text-[#F4EBDD]'
                            : roundResolved
                            ? 'bg-black/15 opacity-50'
                            : isRevealed
                            ? 'bg-[#0A0A09] text-[#F4EBDD] hover:bg-[#E26D27] hover:text-[#0A0A09]'
                            : 'bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                        }`}
                      >
                        {isAccused
                          ? isOniro
                            ? 'Caught! Sharp Eye'
                            : 'Wrong Pick'
                          : `Accuse ${item.name}`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {accusedIdx !== null && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-5 p-5 rounded-2xl bg-[#141312] border border-[#E26D27] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#F4EBDD]">
                    {accusedIdx === currentScenario.oniroIndex
                      ? `Correct! You caught ${currentScenario.clues[currentScenario.oniroIndex].name}.`
                      : `Finessed! ${currentScenario.clues[currentScenario.oniroIndex].name} was the Oniro.`}{' '}
                    <span className="text-[#E26D27]">
                      Secret Word: {currentScenario.secretWord}
                    </span>
                  </p>
                  <p className="text-xs sm:text-sm text-[#B6ABA0] mt-1">
                    {currentScenario.explanation}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setScenarioIdx((i) => (i + 1) % MINI_SCENARIOS.length);
                    setRevealedClues([0, 1]);
                    setAccusedIdx(null);
                  }}
                  className="min-h-[42px] px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-xs flex items-center justify-center gap-1.5 hover:bg-[#F07E38] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Try Next Round</span>
                </button>
              </motion.div>
            )}
          </div>
        </section>

        {/* INTERACTIVE GAME MODES & DECK SIMULATOR */}
        <section
          id="modes"
          className="scroll-mt-28 md:scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-b border-[#2B2825]"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#E26D27]">Game Modes & Twist</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold font-display text-[#F4EBDD]">
                Pick your flavour of wahala
              </h2>
            </div>
            <button
              onClick={() => onStartPlaying(selectedMode)}
              className="text-sm font-bold text-[#E26D27] hover:text-[#F07E38] flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <span>Launch {GAME_MODES.find((m) => m.id === selectedMode)?.title}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Mode Selector Stack */}
            <div className="lg:col-span-7 grid grid-cols-1 gap-4">
              {GAME_MODES.map((mode) => {
                const isSelected = selectedMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setSelectedMode(mode.id)}
                    className={`p-6 rounded-2xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                        : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span
                        className={`font-mono-nums font-bold ${
                          isSelected ? 'text-[#B84F14]' : 'text-[#E26D27]'
                        }`}
                      >
                        {mode.num} · {mode.meta}
                      </span>
                      {isSelected && (
                        <span className="text-xs font-extrabold text-[#0A0A09] flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          Selected
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-2xl font-extrabold font-display">
                      {mode.title}
                    </h3>
                    <p
                      className={`mt-0.5 text-sm font-semibold ${
                        isSelected ? 'text-[#B84F14]' : 'text-[#E26D27]'
                      }`}
                    >
                      {mode.tagline}
                    </p>
                    <p
                      className={`mt-2 text-sm leading-relaxed ${
                        isSelected ? 'text-[#3F3A34]' : 'text-[#B6ABA0]'
                      }`}
                    >
                      {mode.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Interactive Table Deal Simulator */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Table Deal Preview
                  </span>
                  <span className="font-mono-nums text-xs text-[#B6ABA0]">
                    {simPlayers} players
                  </span>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-[#B6ABA0] mb-2">
                    <span>Squad Size</span>
                    <span className="font-mono-nums text-[#F4EBDD] font-semibold">
                      {simPlayers} Players
                    </span>
                  </div>
                  <input
                    type="range"
                    min={
                      selectedMode === 'double_wahala'
                        ? 4
                        : selectedMode === 'na_who_sabi'
                        ? 2
                        : 3
                    }
                    max={12}
                    value={simPlayers}
                    onChange={(e) => setSimPlayers(Number(e.target.value))}
                    className="w-full accent-[#E26D27] cursor-pointer"
                  />
                </div>

                {selectedMode === 'na_who_sabi' ? (
                  <div className="mt-5 space-y-3">
                    <p className="text-xs font-medium text-[#B6ABA0]">
                      Sample Trivia Question (20s Clock)
                    </p>
                    <div className="p-4 rounded-xl bg-[#F4EBDD] text-[#0A0A09]">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#B84F14]">
                        Afrobeats · Na Who Sabi?
                      </p>
                      <p className="mt-1 text-base font-extrabold font-display">
                        Who sang “Ojuelegba”?
                      </p>
                      <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs font-semibold">
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#0A0A09] text-[#F4EBDD]">
                          A. Wizkid
                        </span>
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#0A0A09]/10 text-[#0A0A09]">
                          B. Davido
                        </span>
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#0A0A09]/10 text-[#0A0A09]">
                          C. Burna Boy
                        </span>
                        <span className="px-2.5 py-1.5 rounded-lg bg-[#0A0A09]/10 text-[#0A0A09]">
                          D. Olamide
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#B6ABA0]">
                      Fast answers earn +4 pts! After every turn: “PASS AM ABEG. NEXT PLAYER!”
                    </p>
                  </div>
                ) : (
                  <>
                    {selectedMode !== 'who_be_that' && (
                      <div className="mt-4 flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                        <div>
                          <p className="text-xs font-semibold text-[#F4EBDD]">
                            Oniro Hint Setting
                          </p>
                          <p className="text-xs text-[#B6ABA0]">
                            {simHintOn
                              ? 'Oniros receive a broad category hint'
                              : 'No hint — pure bluffing'}
                          </p>
                        </div>
                        <button
                          onClick={() => setSimHintOn((v) => !v)}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            simHintOn
                              ? 'bg-[#F4EBDD] text-[#0A0A09]'
                              : 'bg-[#E26D27] text-[#0A0A09]'
                          }`}
                        >
                          {simHintOn ? 'Hint On' : 'No Hint'}
                        </button>
                      </div>
                    )}

                    {/* Visualized Card Stack Breakdown */}
                    <div className="mt-5">
                      <p className="text-xs font-medium text-[#B6ABA0] mb-2.5">
                        Cards Dealt Around Table
                      </p>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {Array.from({ length: simPlayers }).map((_, i) => {
                          const isImp = i >= simSquadCount;
                          return (
                            <div
                              key={i}
                              className={`p-2.5 rounded-xl border text-center ${
                                isImp
                                  ? 'bg-[#E26D27] border-[#F07E38] text-[#0A0A09]'
                                  : 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                              }`}
                            >
                              <p className="font-mono-nums text-[11px] opacity-70 font-bold">
                                P{i + 1}
                              </p>
                              <p className="mt-0.5 text-xs font-extrabold">
                                {isImp
                                  ? selectedMode === 'who_be_that'
                                    ? 'Odd Word'
                                    : simHintOn
                                    ? 'Oniro + Hint'
                                    : 'Blind Oniro'
                                  : 'Secret Word'}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                      <p className="mt-3 text-xs text-[#B6ABA0]">
                        Surprise twist: on random rounds, everybody at the table secretly receives an Oniro card.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={() => onStartPlaying(selectedMode)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-extrabold text-sm flex items-center justify-center gap-2 hover:bg-[#F07E38] transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play {GAME_MODES.find((m) => m.id === selectedMode)?.title}</span>
              </button>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          id="how-to-play"
          className="scroll-mt-28 md:scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 border-b border-[#2B2825]"
        >
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#E26D27]">How ONIRO Works</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-extrabold font-display text-[#F4EBDD] text-balance">
              Five quick steps from lobby to accusations
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {HOW_STEPS.map((step) => (
              <div
                key={step.num}
                className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col justify-between"
              >
                <div>
                  <span className="font-mono-nums text-sm font-extrabold text-[#E26D27]">
                    {step.num}
                  </span>
                  <h3 className="mt-2 text-lg font-bold font-display text-[#F4EBDD]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-[#B6ABA0] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* INTERACTIVE NAIJA CULTURE & CATEGORY EXPLORER */}
        <section
          id="categories"
          className="scroll-mt-28 md:scroll-mt-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-[#2B2825] bg-[#141312]">
              <img
                src="/src/assets/images/oniro_party_scene_1796551540615.jpg"
                alt="Nigerian friends laughing around a phone playing ONIRO with suya and small chops"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover min-h-[280px]"
              />
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-8 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <div>
                <p className="text-sm font-semibold text-[#E26D27]">
                  {CATEGORIES.length} Curated Nigerian Categories
                </p>
                <h2 className="mt-2 text-3xl font-extrabold font-display text-[#F4EBDD]">
                  Influencers, brands, politicians, festivals & everyday Naija
                </h2>
                <p className="mt-2 text-sm text-[#B6ABA0]">
                  Tap any category to preview words from the deck. Words never repeat until you clear the category.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        activeCategory === cat.id
                          ? 'bg-[#E26D27] text-[#0A0A09]'
                          : 'bg-[#0A0A09] border border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>

                {/* Live Cream Sample Cards from Selected Category */}
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {categorySampleWords.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-4 rounded-xl bg-[#F4EBDD] text-[#0A0A09]"
                    >
                      <p className="font-extrabold font-display text-base">
                        {entry.word}
                      </p>
                      <p className="text-xs text-[#4A443C] mt-0.5">
                        Hint: <span className="font-bold text-[#B84F14]">{entry.hint}</span> · Odd: {entry.relatedWord}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 pt-6 border-t border-[#2B2825] flex flex-wrap items-center justify-between gap-4">
                <button
                  onClick={onOpenWordBank}
                  className="text-sm font-bold text-[#E26D27] hover:underline cursor-pointer"
                >
                  Browse {wordCount} Words & Add Custom
                </button>
                <button
                  onClick={() => onStartPlaying()}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#F4EBDD] text-[#0A0A09] font-extrabold text-sm flex items-center gap-2 hover:bg-white transition-colors cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>Set Up Game</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-[#2B2825] bg-[#0A0A09]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-lg font-extrabold font-display text-[#F4EBDD]">
              ONIRO
            </p>
            <p className="text-xs text-[#B6ABA0] mt-1">
              Everybody sabi. But who dey lie?
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#B6ABA0]">
            <button
              onClick={() => onOpenInfo('about')}
              className="hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              About
            </button>
            <button
              onClick={() => onOpenInfo('how_to_play')}
              className="hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              How to Play
            </button>
            <button
              onClick={onOpenWordBank}
              className="hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              Word Bank
            </button>
            <button
              onClick={() => onOpenInfo('contact')}
              className="hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              onClick={() => onOpenInfo('privacy')}
              className="hover:text-[#F4EBDD] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
