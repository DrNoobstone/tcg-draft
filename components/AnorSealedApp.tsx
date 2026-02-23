'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Package, 
  RefreshCw, 
  Download, 
  Check, 
  ArrowUpDown, 
  Layers, 
  Copy,
  X,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Eye
} from 'lucide-react';
import { Card, CardPool, Rarity, ElementType, CardType } from '@/types/card';
import { fetchCards, groupCardsByRarity, generatePack } from '@/lib/anor-api';
import Image from 'next/image';

// --- Types ---

type SortKey = 'pull' | 'element' | 'type' | 'cost' | 'rarity';
type SortOrder = 'asc' | 'desc';

// --- Components ---

const RarityBadge = ({ rarity }: { rarity: Rarity }) => {
  const colors = {
    Common: 'bg-neutral-500',
    Uncommon: 'bg-blue-500',
    Rare: 'bg-amber-500',
    Mythic: 'bg-purple-600',
  };
  const label = rarity[0];
  return (
    <div className={`${colors[rarity]} text-white text-[10px] font-bold px-1.5 py-0.5 rounded-sm shadow-sm`}>
      {label}
    </div>
  );
};

const ExportModal = ({ 
  title, 
  cards, 
  onClose 
}: { 
  title: string; 
  cards: string[]; 
  onClose: () => void 
}) => {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(cards.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl"
      >
        <div className="p-6 border-b border-neutral-800 flex justify-between items-center">
          <h3 className="text-xl font-semibold">{title}</h3>
          <button onClick={onClose} className="text-neutral-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        <div className="p-6 max-h-[60vh] overflow-y-auto font-mono text-sm text-neutral-300 bg-black/20">
          {cards.map((name, i) => (
            <div key={i}>{name}</div>
          ))}
        </div>
        <div className="p-6 flex gap-3">
          <button 
            onClick={copyToClipboard}
            className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2 transition-all active:scale-95"
          >
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? 'Copied!' : 'Copy to Clipboard'}
          </button>
          <button 
            onClick={onClose}
            className="px-6 py-3 bg-neutral-800 hover:bg-neutral-700 rounded-xl font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default function AnorSealedApp() {
  const [view, setView] = useState<'landing' | 'opening' | 'pool'>('landing');
  const [allCards, setAllCards] = useState<Card[]>([]);
  const [openedCards, setOpenedCards] = useState<Card[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [sortConfig, setSortConfig] = useState<{ key: SortKey; order: SortOrder }>({ key: 'pull', order: 'asc' });
  const [hoveredCard, setHoveredCard] = useState<Card | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [showExportSelected, setShowExportSelected] = useState(false);
  const [showExportPool, setShowExportPool] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [preloadingProgress, setPreloadingProgress] = useState(0);
  const [isPanelVisible, setIsPanelVisible] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        const cards = await fetchCards();
        setAllCards(cards);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  const handleOpenPacks = async () => {
    setView('opening');
    const pool = groupCardsByRarity(allCards);
    const sessionCards: Card[] = [];
    for (let i = 0; i < 7; i++) {
      sessionCards.push(...generatePack(pool));
    }
    
    setOpenedCards(sessionCards);

    // Preload images
    const imageUrls = Array.from(new Set(sessionCards.map(c => c.face.front.image)));
    let loadedCount = 0;
    
    const preloadImage = (url: string) => {
      return new Promise((resolve) => {
        const img = new window.Image();
        img.src = url;
        img.onload = () => {
          loadedCount++;
          setPreloadingProgress(Math.round((loadedCount / imageUrls.length) * 100));
          resolve(null);
        };
        img.onerror = () => {
          loadedCount++;
          setPreloadingProgress(Math.round((loadedCount / imageUrls.length) * 100));
          resolve(null);
        };
      });
    };

    await Promise.all(imageUrls.map(preloadImage));
    
    // Ensure progress is 100% before transitioning
    setPreloadingProgress(100);
    
    // Small extra delay for smooth transition
    await new Promise(resolve => setTimeout(resolve, 800));
    
    setView('pool');
    setPreloadingProgress(0);
  };

  const handleRestart = () => {
    setOpenedCards([]);
    setSelectedIds(new Set());
    setView('landing');
  };

  const toggleSelection = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  };

  const handleSort = (key: SortKey) => {
    if (sortConfig.key === key) {
      setSortConfig({ key, order: sortConfig.order === 'asc' ? 'desc' : 'asc' });
    } else {
      setSortConfig({ key, order: 'asc' });
    }
  };

  const sortedCards = useMemo(() => {
    const cardsWithOriginalIndex = openedCards.map((card, originalIndex) => ({ card, originalIndex }));
    const { key, order } = sortConfig;

    if (key === 'pull') {
      return order === 'asc' ? cardsWithOriginalIndex : [...cardsWithOriginalIndex].reverse();
    }

    const rarityOrder: Record<Rarity, number> = { Common: 0, Uncommon: 1, Rare: 2, Mythic: 3 };
    const elementOrder: Record<ElementType, number> = { Aeris: 0, Aqua: 1, Ignis: 2, Magica: 3, Terra: 4 };
    const typeOrder: Record<CardType, number> = { Charakter: 0, Ereignis: 1, Manifestation: 2 };

    cardsWithOriginalIndex.sort((a, b) => {
      let comparison = 0;
      switch (key) {
        case 'rarity':
          comparison = rarityOrder[a.card.rarity] - rarityOrder[b.card.rarity];
          break;
        case 'element':
          comparison = elementOrder[a.card.Element] - elementOrder[b.card.Element];
          break;
        case 'type':
          comparison = typeOrder[a.card.type] - typeOrder[b.card.type];
          break;
        case 'cost':
          comparison = a.card.cost - b.card.cost;
          break;
      }
      return order === 'asc' ? comparison : -comparison;
    });

    return cardsWithOriginalIndex;
  }, [openedCards, sortConfig]);

  const selectedCardsSummary = useMemo(() => {
    const summary: Map<string, { card: Card; count: number }> = new Map();
    selectedIds.forEach(id => {
      const idx = parseInt(id);
      const card = openedCards[idx];
      if (card) {
        const existing = summary.get(card.id);
        if (existing) {
          existing.count += 1;
        } else {
          summary.set(card.id, { card, count: 1 });
        }
      }
    });
    return Array.from(summary.values());
  }, [selectedIds, openedCards]);

  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen selection:bg-emerald-500/30" onMouseMove={handleMouseMove}>
      <AnimatePresence mode="wait">
        {view === 'landing' && (
          <motion.div 
            key="landing"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="min-h-screen flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="mb-8 relative">
              <motion.div 
                animate={{ rotate: [0, 5, -5, 0] }}
                transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                className="w-32 h-48 bg-gradient-to-br from-emerald-600 to-emerald-900 rounded-xl shadow-2xl flex items-center justify-center border border-emerald-400/30"
              >
                <Package size={64} className="text-emerald-100/50" />
              </motion.div>
              <div className="absolute -bottom-4 -right-4 bg-neutral-900 border border-neutral-800 px-4 py-2 rounded-full text-sm font-bold shadow-xl">
                7 PACKS
              </div>
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tighter mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white to-neutral-500">
              ANOR TCG
            </h1>
            <p className="text-neutral-400 max-w-md mb-12 text-lg">
              Simulate a sealed pool opening. Open 7 packs, review your cards, and build your strategy.
            </p>
            <button 
              onClick={handleOpenPacks}
              className="group relative px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl shadow-xl shadow-emerald-900/20 transition-all active:scale-95 flex items-center gap-3 overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              <Package size={24} />
              OPEN PACKS
              <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        )}

        {view === 'opening' && (
          <motion.div 
            key="opening"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="min-h-screen flex flex-col items-center justify-center p-6"
          >
            <motion.div 
              animate={{ 
                scale: [1, 1.1, 1],
                rotate: [0, 2, -2, 0]
              }}
              transition={{ repeat: Infinity, duration: 0.5 }}
              className="w-48 h-72 bg-emerald-600 rounded-2xl shadow-2xl flex items-center justify-center"
            >
              <Package size={80} className="text-white animate-pulse" />
            </motion.div>
            <h2 className="mt-12 text-2xl font-bold tracking-widest text-emerald-400 animate-pulse">
              OPENING PACKS...
            </h2>
            {preloadingProgress > 0 && (
              <div className="mt-6 w-64 h-1.5 bg-neutral-900 rounded-full overflow-hidden border border-neutral-800">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${preloadingProgress}%` }}
                  className="h-full bg-emerald-500"
                />
                <p className="text-[10px] text-neutral-500 mt-2 text-center uppercase tracking-widest font-bold">
                  Loading Assets {preloadingProgress}%
                </p>
              </div>
            )}
          </motion.div>
        )}

        {view === 'pool' && (
          <motion.div 
            key="pool"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="p-4 md:p-8 max-w-[1600px] mx-auto"
          >
            {/* Header / Controls */}
            <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6 mb-12 sticky top-0 z-40 bg-neutral-950/80 backdrop-blur-md py-4 border-b border-neutral-900">
              <div>
                <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                  <Layers className="text-emerald-500" />
                  Card Pool
                  <span className="text-sm font-normal text-neutral-500 bg-neutral-900 px-3 py-1 rounded-full">
                    {openedCards.length} Cards
                  </span>
                </h2>
                <p className="text-neutral-500 text-sm mt-1">
                  {selectedIds.size} cards selected for export
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex bg-neutral-900 p-1 rounded-xl border border-neutral-800">
                  <SortButton 
                    active={sortConfig.key === 'pull'} 
                    label="Pull" 
                    onClick={() => handleSort('pull')} 
                    order={sortConfig.key === 'pull' ? sortConfig.order : undefined}
                  />
                  <SortButton 
                    active={sortConfig.key === 'rarity'} 
                    label="Rarity" 
                    onClick={() => handleSort('rarity')} 
                    order={sortConfig.key === 'rarity' ? sortConfig.order : undefined}
                  />
                  <SortButton 
                    active={sortConfig.key === 'element'} 
                    label="Element" 
                    onClick={() => handleSort('element')} 
                    order={sortConfig.key === 'element' ? sortConfig.order : undefined}
                  />
                  <SortButton 
                    active={sortConfig.key === 'type'} 
                    label="Type" 
                    onClick={() => handleSort('type')} 
                    order={sortConfig.key === 'type' ? sortConfig.order : undefined}
                  />
                  <SortButton 
                    active={sortConfig.key === 'cost'} 
                    label="Cost" 
                    onClick={() => handleSort('cost')} 
                    order={sortConfig.key === 'cost' ? sortConfig.order : undefined}
                  />
                </div>

                <div className="h-8 w-px bg-neutral-800 mx-2 hidden sm:block" />

                <div className="flex gap-2">
                  <button 
                    onClick={handleRestart}
                    className="px-4 py-2 bg-red-950/20 hover:bg-red-950/40 text-red-500 border border-red-500/20 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
                  >
                    <RefreshCw size={16} />
                    Restart
                  </button>
                  <button 
                    onClick={() => setShowExportPool(true)}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-xl text-sm font-medium transition-all flex items-center gap-2"
                  >
                    <Download size={16} />
                    Export Pool
                  </button>
                  <button 
                    onClick={() => setShowExportSelected(true)}
                    disabled={selectedIds.size === 0}
                    className="px-4 py-2 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-500 border border-emerald-600/20 rounded-xl text-sm font-medium transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <Check size={16} />
                    Export Selected
                  </button>
                </div>
              </div>
            </header>

            {/* Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4 md:gap-6">
              {sortedCards.map(({ card, originalIndex }) => (
                <motion.div
                  key={`${card.id}-${originalIndex}`}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={{ y: -4 }}
                  className={`
                    relative group cursor-pointer rounded-lg overflow-hidden transition-all duration-300
                    ${selectedIds.has(originalIndex.toString()) ? 'ring-2 ring-emerald-500 ring-offset-4 ring-offset-neutral-950' : 'hover:ring-2 hover:ring-neutral-700 hover:ring-offset-2 hover:ring-offset-neutral-950'}
                  `}
                  onClick={() => toggleSelection(originalIndex.toString())}
                  onMouseEnter={() => setHoveredCard(card)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  <div className="aspect-[2/3] relative bg-neutral-900">
                    <Image 
                      src={card.face.front.image} 
                      alt={card.name}
                      fill
                      sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, (max-width: 1280px) 20vw, (max-width: 1536px) 16vw, 14vw"
                      className="object-cover"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      unoptimized
                    />
                    
                    {/* Overlay Info */}
                    <div className="absolute top-2 right-2">
                      <RarityBadge rarity={card.rarity} />
                    </div>
 
                    {/* Selection Indicator */}
                    {selectedIds.has(originalIndex.toString()) && (
                      <div className="absolute inset-0 bg-emerald-500/10 flex items-center justify-center">
                        <div className="bg-emerald-500 text-white p-2 rounded-full shadow-lg">
                          <Check size={24} strokeWidth={3} />
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Selected Cards Floating Panel */}
      <AnimatePresence>
        {view === 'pool' && selectedCardsSummary.length > 0 && isPanelVisible && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-4xl bg-neutral-900/90 backdrop-blur-xl border border-neutral-800 rounded-2xl shadow-2xl p-4 flex flex-col gap-3"
          >
            <div className="flex justify-between items-center px-2">
              <div className="flex items-center gap-3">
                <h4 className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider flex items-center gap-2">
                  <Check size={12} />
                  Selected Pool ({selectedIds.size})
                </h4>
                <button 
                  onClick={() => setIsPanelVisible(false)}
                  className="flex items-center gap-1 px-2 py-1 hover:bg-neutral-800 rounded-md text-neutral-500 transition-colors"
                  title="Minimize"
                >
                  <span className="text-[9px] font-bold uppercase tracking-widest">Hide</span>
                  <ChevronDown size={14} />
                </button>
              </div>
              <button 
                onClick={() => setSelectedIds(new Set())}
                className="text-[10px] uppercase font-bold text-neutral-500 hover:text-red-400 transition-colors"
              >
                Clear All
              </button>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide px-1">
              {selectedCardsSummary.map(({ card, count }) => (
                <div 
                  key={card.id}
                  className="relative flex-shrink-0 group cursor-help py-1"
                  onMouseEnter={() => setHoveredCard(card)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  <div className="w-16 h-24 relative rounded-md overflow-hidden border border-neutral-700 group-hover:border-emerald-500 transition-colors">
                    <Image 
                      src={card.face.front.image} 
                      alt={card.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      unoptimized
                    />
                  </div>
                  {count > 1 && (
                    <div className="absolute -top-1 -right-1 bg-emerald-600 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-lg ring-2 ring-neutral-900 z-10">
                      {count}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Show Panel Button */}
      <AnimatePresence>
        {view === 'pool' && selectedCardsSummary.length > 0 && !isPanelVisible && (
          <motion.button
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            onClick={() => setIsPanelVisible(true)}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-2 font-bold text-xs uppercase tracking-widest transition-all active:scale-95"
          >
            <Eye size={16} />
            Show Selection ({selectedIds.size})
            <ChevronUp size={16} />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Floating Preview */}
      <AnimatePresence>
        {hoveredCard && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className={`fixed z-50 pointer-events-none top-1/2 -translate-y-1/2 w-[350px] md:w-[450px] shadow-2xl rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-900
              ${mousePos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 0) ? 'left-12' : 'right-12'}
            `}
            style={{
              left: mousePos.x > (typeof window !== 'undefined' ? window.innerWidth / 2 : 0) ? '48px' : 'auto',
              right: mousePos.x <= (typeof window !== 'undefined' ? window.innerWidth / 2 : 0) ? '48px' : 'auto',
            }}
          >
            <Image 
              src={hoveredCard.face.front.image} 
              alt={hoveredCard.name}
              width={450}
              height={675}
              className="w-full h-auto block"
              referrerPolicy="no-referrer"
              priority
              loading="eager"
              unoptimized
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      {showExportSelected && (
        <ExportModal 
          title="Selected Cards" 
          cards={Array.from(selectedIds).map(id => {
            const idx = parseInt(id);
            const card = openedCards[idx];
            return card?.name || '';
          })} 
          onClose={() => setShowExportSelected(false)} 
        />
      )}
      {showExportPool && (
        <ExportModal 
          title="Full Card Pool" 
          cards={openedCards.map(c => c.name)} 
          onClose={() => setShowExportPool(false)} 
        />
      )}
    </div>
  );
}

function SortButton({ 
  active, 
  label, 
  onClick, 
  order 
}: { 
  active: boolean; 
  label: string; 
  onClick: () => void;
  order?: SortOrder;
}) {
  return (
    <button 
      onClick={onClick}
      className={`
        px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all
        ${active ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-neutral-300'}
      `}
    >
      {label}
      {active && (
        <ArrowUpDown size={12} className={order === 'desc' ? 'rotate-180' : ''} />
      )}
    </button>
  );
}
