import React from 'react';
import { DIFFICULTIES, DIFFICULTY_ORDER } from '../../shared/modes.js';

export default function DifficultyPicker({ value, onChange, disabled = false, compact = false }) {
  return (
    <div className={`difficulty-picker ${compact ? 'compact' : ''}`} role="radiogroup" aria-label="Difficulty">
      {DIFFICULTY_ORDER.map((id) => {
        const d = DIFFICULTIES[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled && !active}
            className={`difficulty-option diff-${id} ${active ? 'active' : ''}`}
            onClick={() => !disabled && onChange?.(id)}
          >
            <span className="diff-head">
              <span className="diff-emoji" aria-hidden="true">
                {d.emoji}
              </span>
              <span className="diff-name">{d.name}</span>
              <span className="diff-count">{d.poolSize} cards</span>
            </span>
            {!compact && <span className="diff-desc">{d.description}</span>}
          </button>
        );
      })}
    </div>
  );
}
