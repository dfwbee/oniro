import React from 'react';
import { BookOpen, Star, Volume2, VolumeX } from 'lucide-react';
import { CATEGORIES } from '../data/wordBank';
import { resolveImposterCount } from '../engine/gameEngine';
import {
  CategoryId,
  CategoryMeta,
  FinalGuessSeconds,
  GameMode,
  GameSettings,
  ImposterPreset,
  RoundTimerSeconds,
  TotalRoundsOption,
  TriviaTimerSeconds,
  VotingTimerSeconds,
} from '../types/game';

interface GameSettingsPanelProps {
  settings: GameSettings;
  playerCount: number;
  onChange: (next: GameSettings) => void;
  disabled?: boolean;
  customCategories?: CategoryMeta[];
  favoriteCategories?: CategoryId[];
  onToggleFavoriteCategory?: (id: CategoryId) => void;
  onOpenWordBank?: () => void;
}

const MODES: Array<{ id: GameMode; label: string; desc: string }> = [
  {
    id: 'classic',
    label: 'Classic Oniro',
    desc: 'Squad gets the secret word; Oniro gets a hint (or blind).',
  },
  {
    id: 'double_wahala',
    label: 'Double Wahala',
    desc: '2+ Oniros at the table. Double the suspicion.',
  },
  {
    id: 'who_be_that',
    label: 'Who Be That?',
    desc: 'Odd player gets a closely related word (Fried Rice vs Jollof).',
  },
  {
    id: 'family_wahala',
    label: 'Family Wahala',
    desc: 'Strict Naija parents, family WhatsApp, aunties & Christmas rice.',
  },
  {
    id: 'na_who_sabi',
    label: 'Na Who Sabi?',
    desc: 'Timed Nigerian trivia showdown. Answer fast before clock runs out.',
  },
];

const ROUND_TIMERS: Array<{ value: RoundTimerSeconds; label: string }> = [
  { value: 180, label: '3 Minutes' },
  { value: 300, label: '5 Minutes' },
  { value: 360, label: '6 Minutes' },
  { value: 0, label: 'No Timer' },
];

const VOTING_TIMERS: Array<{ value: VotingTimerSeconds; label: string }> = [
  { value: 30, label: '30s' },
  { value: 60, label: '60s' },
  { value: 90, label: '90s' },
  { value: 0, label: 'No Timer' },
];

const TRIVIA_TIMERS: Array<{ value: TriviaTimerSeconds; label: string }> = [
  { value: 15, label: '15s' },
  { value: 20, label: '20s' },
  { value: 30, label: '30s' },
];

const TOTAL_ROUNDS_OPTIONS: Array<{ value: TotalRoundsOption; label: string }> = [
  { value: 1, label: '1 Round' },
  { value: 3, label: '3 Rounds' },
  { value: 5, label: '5 Rounds' },
  { value: 7, label: '7 Rounds' },
  { value: 0, label: 'Endless' },
];

export const GameSettingsPanel: React.FC<GameSettingsPanelProps> = ({
  settings,
  playerCount,
  onChange,
  disabled = false,
  customCategories = [],
  favoriteCategories = [],
  onToggleFavoriteCategory,
  onOpenWordBank,
}) => {
  const effectiveOniros = resolveImposterCount(Math.max(3, playerCount), settings);
  const allCategories = [
    ...(customCategories.length > 0 ? customCategories : settings.customCategories || []),
    ...CATEGORIES,
  ];
  const isTriviaMode = settings.gameMode === 'na_who_sabi';
  const isFamilyMode = settings.gameMode === 'family_wahala';

  const allSelected =
    !settings.randomCategoryEachRound &&
    allCategories.length > 0 &&
    allCategories.every((c) => settings.selectedCategories.includes(c.id));

  const toggleCategory = (catId: CategoryId) => {
    if (disabled) return;
    // With "All" on, tapping a single category narrows the pool to just that one
    if (allSelected) {
      onChange({ ...settings, selectedCategories: [catId], randomCategoryEachRound: false });
      return;
    }
    const exists = settings.selectedCategories.includes(catId);
    let next = exists
      ? settings.selectedCategories.filter((c) => c !== catId)
      : [...settings.selectedCategories, catId];
    if (next.length === 0) next = [catId];
    onChange({
      ...settings,
      selectedCategories: next,
      randomCategoryEachRound: false,
    });
  };

  const selectAllCategories = () => {
    if (disabled) return;
    onChange({
      ...settings,
      selectedCategories: allCategories.map((c) => c.id),
      randomCategoryEachRound: false,
    });
  };

  const selectFavouriteCategories = () => {
    if (disabled || favoriteCategories.length === 0) return;
    onChange({
      ...settings,
      selectedCategories: favoriteCategories,
      randomCategoryEachRound: false,
    });
  };

  const setImposterPreset = (preset: ImposterPreset) => {
    if (disabled) return;
    onChange({
      ...settings,
      imposterPreset: preset,
    });
  };

  return (
    <div className="space-y-6">
      {/* Game Mode */}
      <div>
        <label className="block text-sm font-semibold text-[#F4EBDD] mb-3">
          Game Mode
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {MODES.map((m) => {
            const active = settings.gameMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({
                    ...settings,
                    gameMode: m.id,
                    imposterPreset:
                      m.id === 'double_wahala' && settings.imposterPreset === '1'
                        ? '2'
                        : settings.imposterPreset,
                    selectedCategories:
                      m.id === 'family_wahala'
                        ? ['family_wahala']
                        : settings.selectedCategories,
                  })
                }
                className={`p-4 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                    : 'bg-[#0A0A09] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold font-display text-sm">
                    {m.label}
                  </span>
                  {active && (
                    <span className="text-xs font-semibold text-[#B84F14]">
                      Active
                    </span>
                  )}
                </div>
                <p
                  className={`mt-1 text-xs leading-snug ${
                    active ? 'text-[#3F3A34]' : 'text-[#B6ABA0]'
                  }`}
                >
                  {m.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Number of Rounds (Custom Game Rule) */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <label className="text-sm font-semibold text-[#F4EBDD]">
            Number of Rounds
          </label>
          <span className="text-xs text-[#E26D27] font-mono-nums font-semibold">
            {settings.totalRounds === 0
              ? 'Endless Free Play'
              : `${settings.totalRounds} Round Series`}
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {TOTAL_ROUNDS_OPTIONS.map((opt) => {
            const active = settings.totalRounds === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                disabled={disabled}
                onClick={() => onChange({ ...settings, totalRounds: opt.value })}
                className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                    : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Trivia Timer vs Deduction Settings */}
      {isTriviaMode ? (
        <div>
          <label className="block text-sm font-semibold text-[#F4EBDD] mb-1">
            Trivia Answer Time Limit
          </label>
          <p className="text-xs text-[#B6ABA0] mb-3">
            Seconds each player gets per Nigerian trivia question
          </p>
          <div className="grid grid-cols-3 gap-2">
            {TRIVIA_TIMERS.map((t) => {
              const active = (settings.triviaTimerSeconds || 20) === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({ ...settings, triviaTimerSeconds: t.value })
                  }
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                      : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {/* Number of Oniros & Oniro Hint Option */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-7">
              <div className="flex items-center justify-between gap-2 mb-3">
                <label className="text-sm font-semibold text-[#F4EBDD]">
                  Number of Oniros
                </label>
                <span className="text-xs text-[#E26D27] font-mono-nums font-semibold">
                  {effectiveOniros} {effectiveOniros === 1 ? 'Oniro' : 'Oniros'}
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {(
                  [
                    { id: '1', label: '1 Oniro' },
                    { id: '2', label: '2 Oniros' },
                    { id: '3', label: '3 Oniros' },
                    { id: 'half', label: 'Half' },
                    { id: 'custom', label: 'Custom' },
                  ] as Array<{ id: ImposterPreset; label: string }>
                ).map((opt) => {
                  const active = settings.imposterPreset === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => setImposterPreset(opt.id)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                          : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Oniro Hint Toggle */}
            <div className="sm:col-span-5">
              <label className="block text-sm font-semibold text-[#F4EBDD] mb-3">
                Oniro Hint
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({ ...settings, imposterGetsHint: true })
                  }
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    settings.imposterGetsHint
                      ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                      : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  Give Hint
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    onChange({ ...settings, imposterGetsHint: false })
                  }
                  className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    !settings.imposterGetsHint
                      ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                      : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  No Hint
                </button>
              </div>
            </div>
          </div>

          {settings.imposterPreset === 'custom' && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
              <span className="text-xs text-[#B6ABA0]">Exact Oniros:</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, playerCount - 1)}
                disabled={disabled}
                value={settings.customImposterCount}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    customImposterCount: Math.max(1, Number(e.target.value) || 1),
                  })
                }
                className="w-20 px-3 py-1.5 rounded-lg bg-[#141312] border border-[#2B2825] text-sm font-mono-nums text-[#F4EBDD]"
              />
            </div>
          )}

          {/* Special Rules & Plot Twists */}
          <div className="p-4 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-3">
            <p className="text-xs font-semibold text-[#E26D27]">
              Custom Game Rules
            </p>

            {settings.gameMode !== 'who_be_that' && (
              <>
                <label className="flex items-center gap-3 text-xs text-[#F4EBDD] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={settings.allowAllOniroTwist !== false}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        allowAllOniroTwist: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#E26D27]"
                  />
                  <span>
                    Secret All-Oniro Twist (random chance everybody gets Oniro card)
                  </span>
                </label>

                <label className="flex items-center gap-3 text-xs text-[#F4EBDD] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={disabled}
                    checked={settings.enableSpecialRoles}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        enableSpecialRoles: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-[#E26D27]"
                  />
                  <span>
                    Enable Special Roles (Chairman 2x Vote, Amebo Inside Scoop, Whistleblower +2)
                  </span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-3 text-xs text-[#F4EBDD] cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={settings.finalGuessEnabled !== false}
                      onChange={(e) =>
                        onChange({
                          ...settings,
                          finalGuessEnabled: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#E26D27]"
                    />
                    <span>Caught Oniro gets Final Word Guess</span>
                  </label>

                  {settings.finalGuessEnabled !== false && (
                    <div className="flex items-center gap-1.5">
                      {([30, 45, 60] as FinalGuessSeconds[]).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            onChange({ ...settings, finalGuessSeconds: sec })
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                            (settings.finalGuessSeconds || 45) === sec
                              ? 'bg-[#E26D27] text-[#0A0A09]'
                              : 'bg-[#141312] text-[#B6ABA0]'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {settings.gameMode === 'double_wahala' && (
              <label className="flex items-center gap-3 text-xs text-[#F4EBDD] cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={settings.knowEachOtherInDoubleWahala}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      knowEachOtherInDoubleWahala: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#E26D27]"
                />
                <span>Let Oniros see their fellow Oniro on their secret card</span>
              </label>
            )}
          </div>

          {/* Round Timer & Voting Timer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#F4EBDD] mb-1">
                Round Timer
              </label>
              <p className="text-xs text-[#B6ABA0] mb-3">
                Host can end early to voting anytime
              </p>
              <div className="grid grid-cols-2 gap-2">
                {ROUND_TIMERS.map((t) => {
                  const active = settings.roundTimerSeconds === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onChange({ ...settings, roundTimerSeconds: t.value })
                      }
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                          : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#F4EBDD] mb-1">
                Voting Timer
              </label>
              <p className="text-xs text-[#B6ABA0] mb-3">
                Time limit for casting secret votes
              </p>
              <div className="grid grid-cols-2 gap-2">
                {VOTING_TIMERS.map((t) => {
                  const active = settings.votingTimerSeconds === t.value;
                  return (
                    <button
                      key={t.value}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        onChange({ ...settings, votingTimerSeconds: t.value })
                      }
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                          : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Categories (hidden lock note for Family Wahala or selectable) */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <label className="text-sm font-semibold text-[#F4EBDD]">
                {isFamilyMode
                  ? 'Theme Pack: Family Wahala'
                  : `Categories (${
                      settings.randomCategoryEachRound
                        ? 'Random'
                        : allSelected
                        ? 'All'
                        : `${settings.selectedCategories.length} selected`
                    })`}
              </label>
              {!isFamilyMode && (
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenWordBank && (
                    <>
                      <button
                        type="button"
                        onClick={onOpenWordBank}
                        className="text-xs font-semibold text-[#F4EBDD] hover:text-[#E26D27] flex items-center gap-1 cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-[#E26D27]" />
                        <span>Custom Packs</span>
                      </button>
                      <span className="text-[#2B2825]">·</span>
                    </>
                  )}
                  {favoriteCategories.length > 0 && (
                    <>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={selectFavouriteCategories}
                        className="text-xs font-semibold text-[#E26D27] hover:underline cursor-pointer"
                      >
                        Favourites
                      </button>
                      <span className="text-[#2B2825]">·</span>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onChange({
                        ...settings,
                        randomCategoryEachRound: !settings.randomCategoryEachRound,
                      })
                    }
                    className={`text-xs font-semibold cursor-pointer ${
                      settings.randomCategoryEachRound
                        ? 'text-[#E26D27]'
                        : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                    }`}
                  >
                    {settings.randomCategoryEachRound
                      ? 'Random Mode On'
                      : 'Random'}
                  </button>
                </div>
              )}
            </div>

            {isFamilyMode ? (
              <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#E26D27]/50 text-xs text-[#B6ABA0]">
                Family Wahala automatically deals topics on strict Nigerian parents, family WhatsApp groups, African aunties, Christmas rice, traditional weddings, and family meetings (plus any custom words you add to Family Wahala).
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  aria-pressed={allSelected}
                  onClick={selectAllCategories}
                  className={`col-span-2 sm:col-span-3 min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    allSelected
                      ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                      : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  <span>All categories</span>
                  <span className="font-mono-nums opacity-70">{allCategories.length}</span>
                </button>
                {allCategories.map((cat) => {
                  const active =
                    !settings.randomCategoryEachRound &&
                    settings.selectedCategories.includes(cat.id);
                  const isFav = favoriteCategories.includes(cat.id);
                  return (
                    <div key={cat.id} className="flex items-stretch">
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleCategory(cat.id)}
                        className={`flex-1 min-h-[42px] px-3 py-2 text-xs font-semibold border text-left transition-colors cursor-pointer truncate ${
                          onToggleFavoriteCategory ? 'rounded-l-xl border-r-0' : 'rounded-xl'
                        } ${
                          active
                            ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                            : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0] hover:text-[#F4EBDD]'
                        }`}
                      >
                        {cat.isCustom ? (<span className="inline-flex items-center gap-1"><Star className="w-3.5 h-3.5" aria-hidden="true" />{cat.name}</span>) : cat.name}
                      </button>
                      {onToggleFavoriteCategory && (
                        <button
                          type="button"
                          onClick={() => onToggleFavoriteCategory(cat.id)}
                          aria-label={`Favourite ${cat.name}`}
                          className={`px-2 border rounded-r-xl flex items-center justify-center cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#B84F14]'
                              : 'bg-[#0A0A09] border-[#2B2825] text-[#787166] hover:text-[#E26D27]'
                          }`}
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              isFav ? 'fill-current text-[#E26D27]' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Voting Rules & Sound */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#2B2825]">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({
                    ...settings,
                    votingRule:
                      settings.votingRule === 'majority' ? 'plurality' : 'majority',
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] cursor-pointer"
              >
                {settings.votingRule === 'majority'
                  ? 'Vote Rule: Strict Majority (>50%)'
                  : 'Vote Rule: Most Votes'}
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({
                    ...settings,
                    anonymousVoting: !settings.anonymousVoting,
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] cursor-pointer"
              >
                {settings.anonymousVoting ? 'Ballot: Anonymous' : 'Ballot: Show Voters'}
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={() =>
                  onChange({
                    ...settings,
                    tieBreakRule:
                      settings.tieBreakRule === 'revote' ? 'random' : 'revote',
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] cursor-pointer"
              >
                {settings.tieBreakRule === 'revote' ? 'Tie: Revote' : 'Tie: Random'}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onChange({ ...settings, soundEnabled: !settings.soundEnabled })
              }
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center gap-2 cursor-pointer"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#E26D27]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#B6ABA0]" />
              )}
              <span>{settings.soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
