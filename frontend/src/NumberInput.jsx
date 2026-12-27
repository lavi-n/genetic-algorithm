import React from 'react';

// A number box that refuses values above max or below zero while typing,
// and raises values below min when you leave the box.
export default function NumberInput({ min, max = Infinity, integer = false, value, onChange, ...props }) {
  function type(text) {
    const number = Number(text);
    if (text !== '' && (number > max || (min >= 0 && number < 0) || (integer && !Number.isInteger(number)))) return;
    onChange(text);
  }

  function leave() {
    if (value !== '' && Number(value) < min) onChange(String(min));
  }

  return (
    <input {...props} type="number" min={min} max={Number.isFinite(max) ? max : undefined} step={integer ? '1' : 'any'}
      value={value} onChange={event => type(event.target.value)} onBlur={leave} />
  );
}
