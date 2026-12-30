const CAT_WIDTH = 286;
const CAT_HEIGHT = 154;
const COL_GAP = 84;
const TIER_GAP = 72;
const TIER_LABEL_HEIGHT = 28;
const SUBNODE_HEIGHT = 54;
const SUBNODE_GAP = 8;
const SUBNODE_TOP_GAP = 14;
const SUBNODE_INDENT = 18;
const PAD_X = 64;
const PAD_Y = 48;

export const TIER_NAMES = {
  1: 'Tier 1 · Foundations',
  2: 'Tier 2 · Describing & Acting',
  3: 'Tier 3 · Expanding & Nuance',
  4: 'Tier 4 · Architecture & Mastery',
};

/**
 * Deterministic zero-overlap layout engine.
 * Recomputes tier row heights dynamically whenever categories expand/collapse.
 */
export function computeGraphLayout(curriculum, expandedSet) {
  const topicsByCat = new Map();
  for (const cat of curriculum.categories) {
    topicsByCat.set(cat.id, []);
  }
  for (const topic of curriculum.topics) {
    if (topicsByCat.has(topic.categoryId)) {
      topicsByCat.get(topic.categoryId).push(topic);
    }
  }

  const tierMap = new Map();
  for (const cat of curriculum.categories) {
    if (!tierMap.has(cat.tier)) tierMap.set(cat.tier, []);
    tierMap.get(cat.tier).push(cat);
  }

  const tierNumbers = [...tierMap.keys()].sort((a, b) => a - b);
  const categoryBoxes = new Map();
  const topicBoxes = new Map();
  const tierLabels = [];

  let cursorY = PAD_Y;
  const maxCols = 3;
  const totalWidth = PAD_X * 2 + maxCols * CAT_WIDTH + (maxCols - 1) * COL_GAP;

  for (const tier of tierNumbers) {
    const cats = tierMap.get(tier);
    tierLabels.push({
      tier,
      text: TIER_NAMES[tier] || `Tier ${tier}`,
      x: PAD_X,
      y: cursorY,
    });
    const rowTopY = cursorY + TIER_LABEL_HEIGHT;
    let maxColHeight = CAT_HEIGHT;

    for (const cat of cats) {
      const x = PAD_X + cat.col * (CAT_WIDTH + COL_GAP);
      const y = rowTopY;
      const isExpanded = expandedSet.has(cat.id);
      const catTopics = topicsByCat.get(cat.id) || [];

      categoryBoxes.set(cat.id, {
        id: cat.id,
        x,
        y,
        w: CAT_WIDTH,
        h: CAT_HEIGHT,
        cx: x + CAT_WIDTH / 2,
        cy: y + CAT_HEIGHT / 2,
        isExpanded,
      });

      let colHeight = CAT_HEIGHT;
      if (isExpanded && catTopics.length > 0) {
        let subY = y + CAT_HEIGHT + SUBNODE_TOP_GAP;
        const subW = CAT_WIDTH - SUBNODE_INDENT;
        for (const t of catTopics) {
          topicBoxes.set(t.id, {
            id: t.id,
            categoryId: cat.id,
            x: x + SUBNODE_INDENT,
            y: subY,
            w: subW,
            h: SUBNODE_HEIGHT,
            cy: subY + SUBNODE_HEIGHT / 2,
          });
          subY += SUBNODE_HEIGHT + SUBNODE_GAP;
        }
        colHeight = subY - SUBNODE_GAP - y;
      }

      if (colHeight > maxColHeight) maxColHeight = colHeight;
    }

    cursorY = rowTopY + maxColHeight + TIER_GAP;
  }

  return {
    width: totalWidth,
    height: cursorY + PAD_Y - TIER_GAP,
    categoryBoxes,
    topicBoxes,
    tierLabels,
  };
}

/**
 * Generates a smooth cubic Bezier path between two category boxes.
 */
export function buildCategoryEdgePath(fromBox, toBox) {
  const sameTier = Math.abs(fromBox.y - toBox.y) < 10;
  if (sameTier) {
    const goingRight = toBox.x > fromBox.x;
    const x1 = goingRight ? fromBox.x + fromBox.w : fromBox.x;
    const x2 = goingRight ? toBox.x : toBox.x + toBox.w;
    const y1 = fromBox.cy;
    const y2 = toBox.cy;
    const midX = (x1 + x2) / 2;
    return `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
  }

  const goingDown = toBox.y > fromBox.y;
  const x1 = fromBox.cx;
  const y1 = goingDown ? fromBox.y + fromBox.h : fromBox.y;
  const x2 = toBox.cx;
  const y2 = goingDown ? toBox.y : toBox.y + toBox.h;
  const deltaY = Math.max(40, Math.abs(y2 - y1) * 0.45);
  const c1y = goingDown ? y1 + deltaY : y1 - deltaY;
  const c2y = goingDown ? y2 - deltaY : y2 + deltaY;
  return `M ${x1} ${y1} C ${x1} ${c1y}, ${x2} ${c2y}, ${x2} ${y2}`;
}
