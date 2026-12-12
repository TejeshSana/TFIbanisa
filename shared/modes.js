/**
 * Difficulty modes decide WHICH cards go into the deck.
 *
 *  - Hard   → every card in the roster.
 *  - Medium → the better-connected ~70% of the roster.
 *  - Easy   → the most "guessable" cards: people who share many films with
 *             many other people *inside the same pool*, so almost every
 *             center card has an obvious match.
 *
 * The ranking is computed from the film database at load time, so adding new
 * movies or characters to tfiData.js automatically re-balances the pools.
 */
import { CHARACTERS, MOVIES } from './tfiData.js';

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const HAND_SIZES = [4, 6, 8];
export const VERIFICATION_MODES = ['classic', 'verified'];
export const TURN_SECONDS = 60;
export const CLAIM_SECONDS = 15;

/**
 * Rank characters from easiest to hardest. We repeatedly remove the card with
 * the fewest co-star links to the cards still remaining (ties → fewer films),
 * then reverse the removal order. The first N entries of the result are the N
 * cards that best match one another.
 */
function computeEaseRanking() {
  const ids = CHARACTERS.map((c) => c.id);
  const known = new Set(ids);
  const links = new Map(ids.map((id) => [id, new Map()])); // id -> (coStar -> sharedFilmCount)
  const films = new Map(ids.map((id) => [id, 0]));

  for (const movie of MOVIES) {
    const cast = [...new Set(movie.people)].filter((p) => known.has(p));
    for (const a of cast) {
      films.set(a, films.get(a) + 1);
      for (const b of cast) {
        if (a !== b) links.get(a).set(b, (links.get(a).get(b) || 0) + 1);
      }
    }
  }

  const remaining = new Set(ids);
  const removed = [];
  const score = (id) => {
    let degree = 0;
    for (const other of links.get(id).keys()) if (remaining.has(other)) degree += 1;
    return degree;
  };

  while (remaining.size > 0) {
    let worst = null;
    let worstScore = Infinity;
    for (const id of remaining) {
      const s = score(id);
      if (s < worstScore || (s === worstScore && films.get(id) < films.get(worst))) {
        worst = id;
        worstScore = s;
      }
    }
    remaining.delete(worst);
    removed.push(worst);
  }
  return removed.reverse();
}

export const EASE_RANKING = computeEaseRanking();

const TOTAL = EASE_RANKING.length;

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    name: 'Easy',
    emoji: '🍿',
    poolSize: Math.min(TOTAL, 45),
    description: 'Big stars & busy character artists who share lots of films. Great for casual fans and kids.'
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    emoji: '🎬',
    poolSize: Math.min(TOTAL, 75),
    description: 'Adds more heroines, directors and composers. You need to know your filmographies.'
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    emoji: '🔥',
    poolSize: TOTAL,
    description: `All ${TOTAL} cards, including rare newcomers and niche crew. For true TFI Banisas.`
  }
};

export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];
export const DEFAULT_DIFFICULTY = 'medium';

export function isDifficulty(id) {
  return typeof id === 'string' && Object.hasOwn(DIFFICULTIES, id);
}

export function getDifficulty(id) {
  return isDifficulty(id) ? DIFFICULTIES[id] : DIFFICULTIES[DEFAULT_DIFFICULTY];
}

/**
 * Card ids for a difficulty. If the table needs more cards than the pool holds
 * (e.g. 8 players × 8 cards on Easy), the next-easiest cards are added so the
 * deal never fails and there is always something left to draw.
 */
export function cardPoolFor(difficultyId, minCards = 0) {
  const size = Math.min(TOTAL, Math.max(getDifficulty(difficultyId).poolSize, Number(minCards) || 0));
  return EASE_RANKING.slice(0, size);
}

export function poolIdsSet(difficultyId) {
  return new Set(cardPoolFor(difficultyId));
}
