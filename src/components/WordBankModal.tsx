import React, { useState } from 'react';
import { Check, FolderPlus, Plus, Search, Star, X } from 'lucide-react';
import { CATEGORIES, getCategoryName } from '../data/wordBank';
import { CategoryId, CategoryMeta, WordEntry } from '../types/game';

interface WordBankModalProps {
  isOpen: boolean;
  onClose: () => void;
  words: WordEntry[];
  customCategories: CategoryMeta[];
  favoriteCategories: CategoryId[];
  onAddCustomCategory: (cat: CategoryMeta) => void;
  onToggleFavoriteCategory: (id: CategoryId) => void;
  onAddLocalWord: (entry: WordEntry) => void;
  onToggleWordActive: (id: string) => void;
}

export const WordBankModal: React.FC<WordBankModalProps> = ({
  isOpen,
  onClose,
  words,
  customCategories,
  favoriteCategories,
  onAddCustomCategory,
  onToggleFavoriteCategory,
  onAddLocalWord,
  onToggleWordActive,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryId | 'all' | 'favourites'>('all');
  const [showAddWord, setShowAddWord] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);

  // Add Word state
  const [newWord, setNewWord] = useState('');
  const [newCategory, setNewCategory] = useState<CategoryId>('naija_food');
  const [newHint, setNewHint] = useState('');
  const [newRelated, setNewRelated] = useState('');
  const [formError, setFormError] = useState('');

  // Add Custom Category state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catError, setCatError] = useState('');

  if (!isOpen) return null;

  const allCategories = [...customCategories, ...CATEGORIES];

  const filteredWords = words.filter((w) => {
    const matchesCat =
      selectedCat === 'all'
        ? true
        : selectedCat === 'favourites'
        ? favoriteCategories.includes(w.category)
        : w.category === selectedCat;
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      w.word.toLowerCase().includes(q) ||
      w.hint.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    const cleanName = catName.trim();
    if (!cleanName) {
      setCatError('Enter a category name (e.g. UNILAG Inside Jokes).');
      return;
    }
    if (
      allCategories.some(
        (c) => c.name.toLowerCase() === cleanName.toLowerCase()
      )
    ) {
      setCatError('A category with that name already exists.');
      return;
    }
    const newId = `custom_cat_${Date.now()}`;
    const newCat: CategoryMeta = {
      id: newId,
      name: cleanName,
      shortDesc: catDesc.trim() || 'Custom squad inside jokes & words',
      isCustom: true,
    };
    onAddCustomCategory(newCat);
    setNewCategory(newId);
    setSelectedCat(newId);
    setCatName('');
    setCatDesc('');
    setShowAddCategory(false);
    setShowAddWord(true);
  };

  const handleAddWord = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanWord = newWord.trim();
    const cleanHint = newHint.trim();
    if (!cleanWord || !cleanHint) {
      setFormError('Please enter both a secret word and an easy hint.');
      return;
    }
    if (words.some((w) => w.word.toLowerCase() === cleanWord.toLowerCase())) {
      setFormError('That word already exists in your word bank.');
      return;
    }

    onAddLocalWord({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      word: cleanWord,
      category: newCategory,
      hint: cleanHint,
      relatedWord: newRelated.trim() || cleanWord,
      alternativeSpellings: [],
      isActive: true,
      isCustom: true,
    });

    setNewWord('');
    setNewHint('');
    setNewRelated('');
    setShowAddWord(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-4xl bg-[#141312] border border-[#2B2825] rounded-t-3xl sm:rounded-2xl p-6 sm:p-8 max-h-[90vh] flex flex-col text-[#F4EBDD]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#2B2825]">
          <div>
            <h2 className="text-2xl font-semibold font-display">
              Naija Word Bank & Custom Packs
            </h2>
            <p className="text-sm text-[#B6ABA0] mt-0.5">
              {words.filter((w) => w.isActive).length} active words across {allCategories.length} categories · {favoriteCategories.length} favourited
            </p>
          </div>
          <button
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27] transition-colors cursor-pointer"
            aria-label="Close word bank"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Add Custom Category / Word Bar */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#B6ABA0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search words or hints (e.g. Amala, Christmas Rice, Lecturers)..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none focus:border-[#E26D27]"
            />
          </div>
          <button
            onClick={() => {
              setShowAddCategory((v) => !v);
              setShowAddWord(false);
            }}
            className="min-h-[44px] px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] font-semibold text-sm flex items-center justify-center gap-2 hover:border-[#E26D27] transition-colors cursor-pointer whitespace-nowrap"
          >
            <FolderPlus className="w-4 h-4 text-[#E26D27]" />
            <span>New Category</span>
          </button>
          <button
            onClick={() => {
              setShowAddWord((v) => !v);
              setShowAddCategory(false);
            }}
            className="min-h-[44px] px-4 py-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F07E38] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Word</span>
          </button>
        </div>

        {showAddCategory && (
          <form
            onSubmit={handleAddCategory}
            className="mt-4 p-4 rounded-xl bg-[#0A0A09] border border-[#E26D27] space-y-3"
          >
            <p className="text-xs font-semibold text-[#E26D27]">
              Create Custom Category (e.g. Campus Inside Jokes, Office Gist, Course Codes)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category Name (e.g. UNILAG Squad)"
                maxLength={36}
                className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
              />
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short description (e.g. Lecturers, GST courses & Moremi hall)"
                maxLength={70}
                className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
              />
            </div>
            {catError && <p className="text-xs text-[#FF7A66]">{catError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddCategory(false)}
                className="px-4 py-2 rounded-xl bg-[#1E1C1A] text-sm text-[#F4EBDD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#E26D27] text-sm font-semibold text-[#0A0A09] hover:bg-[#F07E38] cursor-pointer"
              >
                Create Category
              </button>
            </div>
          </form>
        )}

        {showAddWord && (
          <form
            onSubmit={handleAddWord}
            className="mt-4 p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#B6ABA0] mb-1">
                  Secret Word / Phrase
                </label>
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="e.g. Prof Adewale or GST 101"
                  className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B6ABA0] mb-1">
                  Category
                </label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as CategoryId)}
                  className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                >
                  {allCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.isCustom ? `${c.name} (custom)` : c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B6ABA0] mb-1">
                  Custom Oniro Hint
                </label>
                <input
                  type="text"
                  value={newHint}
                  onChange={(e) => setNewHint(e.target.value)}
                  placeholder="e.g. Strict 8 AM lecturer"
                  className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#B6ABA0] mb-1">
                  Related Word (for Who Be That?)
                </label>
                <input
                  type="text"
                  value={newRelated}
                  onChange={(e) => setNewRelated(e.target.value)}
                  placeholder="e.g. Dr Okeke"
                  className="w-full px-3 py-3 rounded-xl bg-[#141312] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                />
              </div>
            </div>
            {formError && <p className="text-xs text-[#FF7A66]">{formError}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddWord(false)}
                className="px-4 py-2 rounded-xl bg-[#1E1C1A] text-sm text-[#F4EBDD] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#F4EBDD] text-sm font-semibold text-[#0A0A09] hover:bg-white cursor-pointer"
              >
                Save Word
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Strip with Favourite Toggle */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setSelectedCat('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCat === 'all'
                ? 'bg-[#F4EBDD] text-[#0A0A09]'
                : 'bg-[#0A0A09] text-[#B6ABA0] hover:text-[#F4EBDD]'
            }`}
          >
            All ({words.length})
          </button>
          <button
            onClick={() => setSelectedCat('favourites')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer ${
              selectedCat === 'favourites'
                ? 'bg-[#E26D27] text-[#0A0A09]'
                : 'bg-[#0A0A09] text-[#B6ABA0] hover:text-[#F4EBDD]'
            }`}
          >
            <Star className="w-3 h-3 fill-current" />
            <span>Favourites ({favoriteCategories.length})</span>
          </button>
          {allCategories.map((c) => {
            const isFav = favoriteCategories.includes(c.id);
            return (
              <div key={c.id} className="flex items-center shrink-0">
                <button
                  onClick={() => setSelectedCat(c.id)}
                  className={`pl-3 pr-1.5 py-1.5 rounded-l-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCat === c.id
                      ? 'bg-[#E26D27] text-[#0A0A09]'
                      : 'bg-[#0A0A09] text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  {c.name}
                </button>
                <button
                  onClick={() => onToggleFavoriteCategory(c.id)}
                  title={isFav ? 'Remove from favourites' : 'Save to favourites'}
                  className={`pr-3 pl-1 py-1.5 rounded-r-lg text-xs transition-colors cursor-pointer ${
                    selectedCat === c.id
                      ? 'bg-[#E26D27] text-[#0A0A09]'
                      : 'bg-[#0A0A09] text-[#B6ABA0] hover:text-[#E26D27]'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      isFav ? 'fill-current text-[#E26D27]' : ''
                    } ${selectedCat === c.id && isFav ? '!text-[#0A0A09]' : ''}`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        {/* Word List */}
        <div className="mt-3 flex-1 overflow-y-auto divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825]">
          {filteredWords.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#B6ABA0]">
              No words in this view yet. Add custom words or switch category!
            </div>
          ) : (
            filteredWords.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <span
                    className={`font-semibold truncate block ${
                      item.isActive ? 'text-[#F4EBDD]' : 'text-[#787166] line-through'
                    }`}
                  >
                    {item.word}
                  </span>
                  <p className="text-xs text-[#B6ABA0] truncate mt-0.5">
                    {getCategoryName(item.category, customCategories)} · Hint: {item.hint} · Odd: {item.relatedWord}
                  </p>
                </div>
                <button
                  onClick={() => onToggleWordActive(item.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors shrink-0 ${
                    item.isActive
                      ? 'bg-[#F4EBDD] text-[#0A0A09]'
                      : 'bg-[#1E1C1A] text-[#B6ABA0]'
                  }`}
                >
                  {item.isActive && <Check className="w-3.5 h-3.5" />}
                  <span>{item.isActive ? 'Active' : 'Off'}</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
