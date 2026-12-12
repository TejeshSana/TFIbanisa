import React from 'react';
import { X, Sparkles, ShieldCheck, Users } from 'lucide-react';
import { CHARACTERS, MOVIES } from '../../shared/tfiData.js';

export default function HowToPlayModal({ onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>How to Play TFI Banisa</h2>
            <p className="modal-subtitle">Match a co-star. Name the Telugu film. Empty your hand first.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="rules-list">
          <div className="rule-step">
            <span className="rule-num">01</span>
            <div>
              <h4>Pick a Mode &amp; Deal</h4>
              <p><strong>Easy</strong> uses big stars who share lots of films, <strong>Medium</strong> adds more of the roster, <strong>Hard</strong> uses every card. Each player gets 4, 6 or 8 cards and one card starts face-up in the center.</p>
            </div>
          </div>
          <div className="rule-step">
            <span className="rule-num">02</span>
            <div>
              <h4>Match a Co-Star or Crew</h4>
              <p>On your turn, pick a card from your hand that worked in the <strong>same Telugu film</strong> as the center card, and type the film name.</p>
            </div>
          </div>
          <div className="rule-step">
            <span className="rule-num">03</span>
            <div>
              <h4>Accept or Challenge!</h4>
              <p>In <strong>Classic Mode</strong>, other players vote to Accept or Challenge. If challenged &amp; unproven, you take the card back + draw 1 penalty card! (Verified real matches in our TFI DB automatically overrule false challenges.)</p>
            </div>
          </div>
          <div className="rule-step">
            <span className="rule-num">04</span>
            <div>
              <h4>No Match? Draw &amp; Pass</h4>
              <p>Can&apos;t think of a film? Tap the Draw Pile to pick up 1 card and pass the turn. Run out of time (60s) and you draw a penalty card. First player to play their last card wins!</p>
            </div>
          </div>
        </div>

        <div className="mode-badges">
          <div className="mode-badge">
            <Users size={16} /> <span>2–8 Players + AI Bots</span>
          </div>
          <div className="mode-badge">
            <ShieldCheck size={16} /> <span>{MOVIES.length}+ Verified Films</span>
          </div>
          <div className="mode-badge">
            <Sparkles size={16} /> <span>{CHARACTERS.length} TFI Characters</span>
          </div>
        </div>
      </div>
    </div>
  );
}
