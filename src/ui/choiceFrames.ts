export interface Card {
  id: string;
  x: number;
  y: number;
}

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

const EDGE = 7;

/**
 * The dashed frames of a «choose one» group. One frame holds the whole group, unless a card that is
 * no part of the choice lies between them: then each has its own frame, joined by `bridges` above it.
 */
export function choiceFrames(
  members: readonly Card[],
  all: readonly Card[],
  width: number,
  height: number,
): { frames: Frame[]; bridges: { x1: number; x2: number; y: number }[] } {
  const around = (cards: readonly Card[]): Frame => {
    const x = Math.min(...cards.map((c) => c.x)) - EDGE;
    const y = Math.min(...cards.map((c) => c.y)) - EDGE;
    return {
      x,
      y,
      width: Math.max(...cards.map((c) => c.x)) + width + EDGE - x,
      height: Math.max(...cards.map((c) => c.y)) + height + EDGE - y,
    };
  };
  const whole = around(members);
  const ids = new Set(members.map((m) => m.id));
  const stranger = all.some(
    (c) => !ids.has(c.id) && c.x < whole.x + whole.width && c.x + width > whole.x && c.y < whole.y + whole.height && c.y + height > whole.y,
  );
  if (!stranger) return { frames: [whole], bridges: [] };
  const frames = members.map((m) => around([m])).sort((a, b) => a.x - b.x);
  const bridges = frames.slice(1).map((f, i) => ({ x1: frames[i].x + frames[i].width, x2: f.x, y: Math.min(f.y, frames[i].y) }));
  return { frames, bridges: bridges.filter((b) => b.x2 > b.x1) };
}
