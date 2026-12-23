import React, { useState } from 'react';
import ReflectivityPlot, { Toggle } from './ReflectivityPlot.jsx';
import SldChart from './SldPlot.jsx';

// One large reflectivity plot with two SLD plots below. The y-scale switch drives all three.
export default function PlotSet({ reflectivity, below }) {
  const [scale, setScale] = useState('linear');
  return (
    <div className="plot-set">
      <div className="plot-bar" role="group" aria-label="Y axis for all three plots">
        <strong>Y axis, all three plots</strong>
        <Toggle label="Logarithmic y axis on all three plots" off="Linear" on="Log" checked={scale === 'log'} onChange={checked => setScale(checked ? 'log' : 'linear')} />
      </div>
      <ReflectivityPlot {...reflectivity} scale={scale} />
      <div className="sld-row">
        {below.map(chart => <SldChart key={chart.title} {...chart} scale={scale} />)}
      </div>
    </div>
  );
}
