import React, { useState, useMemo } from 'react';
import { X, Search } from 'lucide-react';
import { CHARACTERS, CATEGORIES } from '../../shared/tfiData.js';
import TfiCard from './TfiCard.jsx';

export default function RosterModal({ onClose }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHARACTERS.filter((c) => {
      const catOk = activeCategory === 'All' || c.category === activeCategory;
      const qOk =
        !q || c.name.toLowerCase().includes(q) || c.tagline.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [query, activeCategory]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>TFI Banisa Deck ({CHARACTERS.length} Cards)</h2>
            <p className="modal-subtitle">
              Expanded online roster across Heroes, Heroines, Comedians, Directors, Music, Villains & Character Artists
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="roster-controls">
          <div className="search-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search actor, director, tagline..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="filter-pills">
            {['All', ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`filter-pill ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="roster-grid">
          {filtered.map((char) => (
            <div key={char.id} className="roster-item">
              <TfiCard charId={char.id} size="sm" />
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="empty-state">No TFI legends match "{query}".</div>
          )}
        </div>
      </div>
    </div>
  );
}
