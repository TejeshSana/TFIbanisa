import React, { useState } from 'react';
import { Crown, Sparkles, Laugh, Clapperboard, Music, Flame, Drama } from 'lucide-react';
import { CHARACTER_MAP, CATEGORY_STYLES } from '../../shared/tfiData.js';
import { CHARACTER_IMAGES } from '../../shared/characterImages.js';

const CATEGORY_ICONS = {
  Hero: Crown,
  Heroine: Sparkles,
  Comedian: Laugh,
  Director: Clapperboard,
  'Music Director': Music,
  Villain: Flame,
  'Character Artist': Drama
};

function getInitials(name) {
  const parts = name.replace(/['.]/g, '').split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function TfiCardBack({ size = 'md', onClick, badgeText }) {
  return (
    <div
      className={`tfi-card tfi-card-back size-${size} ${onClick ? 'clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="card-back-inner">
        <div className="card-back-border">
          <div className="card-back-emblem">★</div>
          <div className="card-back-title">TFI</div>
          <div className="card-back-subtitle">BANISA</div>
          {badgeText && <div className="card-back-count">{badgeText}</div>}
        </div>
      </div>
    </div>
  );
}

export default function TfiCard({
  charId,
  size = 'md',
  selected = false,
  highlightMatch = false,
  disabled = false,
  onClick,
  subLabel
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const char = CHARACTER_MAP[charId];
  if (!char) return null;

  const catStyle = CATEGORY_STYLES[char.category] || CATEGORY_STYLES.Hero;
  const Icon = CATEGORY_ICONS[char.category] || Crown;
  const initials = getInitials(char.name);
  const imageUrl = !imgFailed ? CHARACTER_IMAGES[charId] : null;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`tfi-card size-${size} ${selected ? 'selected' : ''} ${
        highlightMatch ? 'has-match' : ''
      } ${disabled ? 'disabled' : ''}`}
      style={{
        '--card-accent': char.accent || catStyle.color,
        '--card-bg': catStyle.bg
      }}
    >
      <div className="card-foil" />
      <div className="card-inner">
        <div className="card-top-bar">
          <span className="card-category-pill">
            <Icon size={size === 'sm' ? 10 : 12} />
            <span>{catStyle.badge}</span>
          </span>
          <span className="card-era">{char.era}</span>
        </div>

        {imageUrl ? (
          <div className="card-photo-wrap">
            <img
              src={imageUrl}
              alt={char.name}
              className="card-photo"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
            />
          </div>
        ) : (
          <div className="card-portrait-ring">
            <div className="card-portrait-glow" />
            <div className="card-monogram">{initials}</div>
            <div className="card-portrait-icon">
              <Icon size={size === 'lg' ? 22 : size === 'sm' ? 14 : 18} />
            </div>
          </div>
        )}

        <div className="card-info">
          <div className={`card-name ${char.name.length > 13 ? 'long' : ''}`}>{char.name}</div>
          {subLabel && <div className="card-tagline">{subLabel}</div>}
        </div>
      </div>
    </button>
  );
}
