/**
 * The arithmetic behind the two market-design tools, Market Depth Budget and
 * Rewards Check. Pure functions and no randomness: the same inputs always give
 * the same answer, so anyone can check it.
 */

/* ------------------------------------------------- Market Depth Budget --- */

/** Hanson's LMSR, binary market. `q` is net YES shares, `b` the depth. */
const cost = (q: number, b: number) => b * Math.log(1 + Math.exp(q / b))
const priceAt = (q: number, b: number) => 1 / (1 + Math.exp(-q / b))
/** The inventory that puts the marginal price at p. */
const inventoryAt = (p: number, b: number) => b * Math.log(p / (1 - p))

/** The largest cheque this market maker can ever be asked to write. */
export const worstCase = (b: number) => b * Math.LN2

export interface Fill {
  shares: number
  average: number
  slippage: number
}

/** Buy `dollars` of YES from a market maker of depth b, starting at price p. */
export function buyFromMarketMaker(dollars: number, p: number, b: number): Fill & { end: number } {
  const q = inventoryAt(p, b)
  const before = cost(q, b)
  // Cost rises with every share, so the size that costs `dollars` can be bisected.
  let lo = 0
  let hi = Math.max(dollars * 4, b * 8)
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2
    if (cost(q + mid, b) - before < dollars) lo = mid
    else hi = mid
  }
  const shares = (lo + hi) / 2
  const average = shares > 0 && dollars > 0 ? dollars / shares : p
  return { shares, average, end: priceAt(q + shares, b), slippage: (average - p) / p }
}

export interface Book {
  levels: number
  /** Shares resting at each level. */
  size: number
  /** Cents between levels. */
  step: number
}

/** The same order against a book of resting orders. */
export function buyFromBook(dollars: number, p: number, book: Book): Fill & { spent: number; filled: boolean } {
  let spent = 0
  let shares = 0
  for (let level = 1; level <= book.levels && spent < dollars; level++) {
    const price = Math.min(0.999, p + (level * book.step) / 100)
    const here = Math.min(dollars - spent, book.size * price)
    spent += here
    shares += here / price
  }
  const average = shares > 0 ? spent / shares : p
  return { shares, average, slippage: (average - p) / p, spent, filled: spent >= dollars - 1e-9 }
}

/** The smallest depth that keeps slippage on this order at or under `target`. */
export function depthForSlippage(dollars: number, p: number, target: number): number {
  let lo = 10
  let hi = 5_000_000
  for (let i = 0; i < 70; i++) {
    const mid = Math.sqrt(lo * hi)
    if (buyFromMarketMaker(dollars, p, mid).slippage > target) lo = mid
    else hi = mid
  }
  return hi
}

/* ------------------------------------------------------- Rewards Check --- */

export interface Program {
  /** Paid out each day, in dollars. */
  pool: number
  /** Cents from the midpoint. Quotes further out score nothing. */
  maxSpread: number
  /** The smallest order that earns, in shares. */
  minSize: number
  farmers: number
  /** Share of incoming trades that find the farmers' quotes already gone. */
  cancelRate: number
  honest: number
  /** Cents from the midpoint. Honest makers need an edge, so they quote wider. */
  honestSpread: number
  honestSize: number
  /** Shares traders try to trade each day. */
  flow: number
  twoSided: boolean
  /** Makers whose quotes fill less often than this earn nothing. The proposed fix. */
  fillFloor: number
}

/** Farmers sit as close to the midpoint as the tick allows. In cents. */
export const FARMER_SPREAD = 0.1
const SAMPLES = 1440 // the published rule reads the book once a minute, for a day

/** Polymarket's published score for one resting order. */
export function scoreOrder(spread: number, size: number, maxSpread: number): number {
  if (spread > maxSpread) return 0
  return ((maxSpread - spread) / maxSpread) ** 2 * size
}

export function runProgram(p: Program) {
  // Both groups quote the same on each side, so Q_min is the score of one side.
  // A one-sided quote is scored at a third.
  const side = p.twoSided ? 1 : 1 / 3
  const farmerScore = scoreOrder(FARMER_SPREAD, p.minSize, p.maxSpread) * side
  const honestScore = scoreOrder(p.honestSpread, p.honestSize, p.maxSpread) * side

  // Farmers are tighter, so trades reach them first.
  const farmerShown = p.farmers * p.minSize
  const honestShown = p.honest * p.honestSize
  const reachFarmers = Math.min(p.flow, farmerShown * SAMPLES)
  const farmerFilled = reachFarmers * (1 - p.cancelRate)
  const honestFilled = Math.min(Math.max(0, p.flow - farmerFilled), honestShown * SAMPLES)
  const farmerFillRate = reachFarmers > 0 ? farmerFilled / reachFarmers : 0

  // The fix: a group whose fill rate is under the floor earns nothing.
  const farmersQualify = farmerFillRate >= p.fillFloor
  const farmerPoints = farmersQualify ? p.farmers * farmerScore : 0
  const honestPoints = p.honest * honestScore
  const points = farmerPoints + honestPoints
  const farmerReward = points > 0 ? (p.pool * farmerPoints) / points : 0
  const honestReward = points > 0 ? (p.pool * honestPoints) / points : 0

  const filled = farmerFilled + honestFilled
  return {
    farmerScore,
    honestScore,
    farmerReward,
    honestReward,
    farmerFilled,
    honestFilled,
    filled,
    farmerFillRate,
    farmersQualify,
    costPerShare: filled > 0 ? p.pool / filled : Infinity,
    /** What the book shows, against what traders got once the tight quotes were pulled. */
    shownSpread: farmerShown > 0 ? FARMER_SPREAD : p.honestSpread,
    realSpread: filled > 0 ? (farmerFilled * FARMER_SPREAD + honestFilled * p.honestSpread) / filled : p.honestSpread,
    shownDepth: farmerShown + honestShown,
    realDepth: farmerShown * (1 - p.cancelRate) + honestShown,
  }
}
