// Helpers for the layer list. A repeat group is a run of neighbouring layers with the same group id.

// Split the list into blocks: one per group, and one per ungrouped layer.
export function toBlocks(layers) {
  const blocks = [];
  for (const layer of layers) {
    const last = blocks[blocks.length - 1];
    if (layer.group !== null && last?.group === layer.group) last.layers.push(layer);
    else blocks.push({ group: layer.group, layers: [layer] });
  }
  return blocks;
}

const flatten = blocks => blocks.flatMap(block => block.layers);

// Swap two items, never moving the first (Air) or last (substrate) of the full stack.
function swap(items, index, direction, firstMovable, lastMovable) {
  const target = index + direction;
  if (index < firstMovable || index > lastMovable || target < firstMovable || target > lastMovable) return items;
  const updated = [...items];
  [updated[index], updated[target]] = [updated[target], updated[index]];
  return updated;
}

// A grouped layer moves inside its group. An ungrouped layer jumps over a whole group.
export function moveLayer(layers, id, direction) {
  const blocks = toBlocks(layers);
  const index = blocks.findIndex(block => block.layers.some(layer => layer.id === id));
  const block = blocks[index];
  if (block.group === null) return flatten(swap(blocks, index, direction, 1, blocks.length - 2));
  const position = block.layers.findIndex(layer => layer.id === id);
  const inside = swap(block.layers, position, direction, 0, block.layers.length - 1);
  return flatten(blocks.map((item, i) => (i === index ? { ...item, layers: inside } : item)));
}

export function moveGroup(layers, group, direction) {
  const blocks = toBlocks(layers);
  const index = blocks.findIndex(block => block.group === group);
  return flatten(swap(blocks, index, direction, 1, blocks.length - 2));
}

// A group left with fewer than 2 layers is dissolved.
export function dissolveSmallGroups(layers) {
  return flatten(toBlocks(layers).map(block => (block.group !== null && block.layers.length < 2
    ? { ...block, layers: block.layers.map(layer => ({ ...layer, group: null })) }
    : block)));
}

// True when the selected ids are 2+ ungrouped neighbours, excluding Air and the substrate.
export function canGroup(layers, selected) {
  const indexes = layers.map((layer, i) => (selected.includes(layer.id) ? i : -1)).filter(i => i >= 0);
  return indexes.length >= 2
    && indexes[0] > 0
    && indexes[indexes.length - 1] < layers.length - 1
    && indexes[indexes.length - 1] - indexes[0] === indexes.length - 1
    && indexes.every(i => layers[i].group === null);
}
