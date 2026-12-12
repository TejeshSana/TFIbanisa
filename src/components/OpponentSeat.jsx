import React from 'react';
import { Bot, WifiOff } from 'lucide-react';

export default function OpponentSeat({ player, isTurn, secondsLeft }) {
  const visibleCards = Math.min(Math.max(player.handCount || 0, 0), 8);
  const mid = (visibleCards - 1) / 2;

  return (
    <div className={`table-seat ${isTurn ? 'active-turn' : ''} ${player.connected === false ? 'offline' : ''}`}>
      <div className="seat-fan" aria-hidden="true">
        {Array.from({ length: visibleCards }).map((_, idx) => {
          const offset = idx - mid;
          return (
            <div
              key={idx}
              className="mini-card-back"
              style={{
                '--rot': `${offset * 7}deg`,
                '--tx': `${offset * 10}px`,
                '--ty': `${Math.abs(offset) * 1.8}px`
              }}
            >
              <span>★</span>
            </div>
          );
        })}
      </div>

      <div className="seat-card-plate">
        <div className="seat-avatar" style={{ background: player.avatarColor }}>
          {player.isBot ? <Bot size={14} /> : player.name[0]?.toUpperCase()}
        </div>
        <div className="seat-info">
          <div className="seat-name">
            {player.name}
            {player.connected === false && <WifiOff size={11} className="offline-icon" aria-label="offline" />}
            {isTurn && secondsLeft !== null && (
              <span className={`seat-timer ${secondsLeft <= 10 ? 'urgent' : ''}`}>
                {secondsLeft}s
              </span>
            )}
          </div>
          <div className="seat-stats">
            <span>{player.handCount} {player.handCount === 1 ? 'card' : 'cards'}</span>
            {player.score > 0 && <span> · 🏆 {player.score}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
