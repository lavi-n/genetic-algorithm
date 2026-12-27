import React from 'react';
import { toBlocks } from './stack.js';

// Hue and saturation of each colour: blue, slate, sky, grey, light blue.
const colours = [[214, 45], [215, 16], [198, 55], [220, 8], [205, 70]];

// One colour per block. The layers of a repeat group are shades of it, darkest at the top.
function layerFills(layers) {
  const fills = {};
  toBlocks(layers.slice(1, -1)).forEach((block, blockIndex) => {
    const [hue, saturation] = colours[blockIndex % colours.length];
    block.layers.forEach((layer, i) => {
      const lightness = block.group === null ? 73 : 58 + (28 * i) / Math.max(1, block.layers.length - 1);
      fills[layer.id] = `hsl(${hue}, ${saturation}%, ${lightness}%)`;
    });
  });
  return fills;
}

// Cross-section of the stack, top layer first. Heights are indicative, not to scale.
export default function SampleDiagram({ layers, repeats, mode }) {
  const fills = layerFills(layers);
  let y = 70;
  const bands = layers.map((layer, i) => {
    const air = i === 0;
    const substrate = i === layers.length - 1;
    const thickness = Number(layer.thickness) || 0;
    const height = air ? 0 : substrate ? 56 : Math.min(72, 26 + Math.sqrt(Math.max(0, thickness)) * 2);
    const band = { layer, y, height, substrate, fill: substrate ? 'url(#hatch)' : fills[layer.id] };
    y += height;
    return band;
  });
  // One bracket per repeat group: the block is drawn once and labelled with its count.
  const brackets = toBlocks(layers).filter(block => block.group !== null).map(block => {
    const own = bands.filter(band => band.layer.group === block.group);
    const last = own[own.length - 1];
    return { group: block.group, top: own[0].y, bottom: last.y + last.height };
  });
  const bandWidth = brackets.length ? 250 : 300;
  const center = 10 + bandWidth / 2;
  const beam = mode === 'xray' ? '#1f5fae' : '#14233b';

  return (
    <figure className="sample">
      <svg viewBox={`0 0 320 ${y + 4}`} role="img" aria-label={`Sample cross-section: ${layers.map(l => l.name || 'No formula').join(', ')}`}>
        <defs>
          <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="#b9c2cf" />
            <line x1="0" x2="0" y1="0" y2="8" stroke="#8b97a8" strokeWidth="2" />
          </pattern>
          <marker id="head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L8 4L0 8z" fill={beam} />
          </marker>
        </defs>
        <path d="M30 14L160 70" stroke={beam} strokeWidth="2.5" markerEnd="url(#head)" />
        <path d="M160 70L290 14" stroke={beam} strokeWidth="2.5" markerEnd="url(#head)" />
        <path d="M96 70A64 64 0 0 1 101 45" fill="none" stroke="#5b6778" />
        <text x="84" y="62">θ</text>
        <text x="160" y="24" textAnchor="middle">{layers[0]?.name}</text>
        {bands.slice(1).map(({ layer, y, height, fill, substrate }) => (
          <g key={layer.id}>
            <rect x="10" y={y} width={bandWidth} height={height} fill={fill} stroke="#14233b" />
            <rect x={center - 80} y={y + height / 2 - 10} width="160" height="20" rx="3" fill="white" fillOpacity="0.85" />
            <text x={center} y={y + height / 2 + 4} textAnchor="middle">
              {layer.name || 'No formula'}{!substrate && layer.thickness !== '' ? `, ${layer.thickness} Å` : ''}
            </text>
          </g>
        ))}
        {brackets.map(({ group, top, bottom }) => (
          <g key={group}>
            <path d={`M266 ${top + 2}h8V${bottom - 2}h-8`} fill="none" stroke="#14233b" strokeWidth="1.5" />
            <text x="280" y={(top + bottom) / 2 + 4}>×{repeats[group]}</text>
          </g>
        ))}
      </svg>
      <figcaption>Sample cross-section, not to scale</figcaption>
    </figure>
  );
}
