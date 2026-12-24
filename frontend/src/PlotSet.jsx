import React, { useState } from 'react';
import ReflectivityPlot, { Toggle } from './ReflectivityPlot.jsx';
import SldChart from './SldPlot.jsx';

// One large reflectivity plot with two SLD plots below. The y-scale switch applies to reflectivity only.
export default function PlotSet({ reflectivity, below }) {
  const [scale, setScale] = useState('linear');
  return (
    <div className="plot-set">
      <div className="plot-bar" role="group" aria-label="Y axis for reflectivity">
        <strong>Reflectivity y axis</strong>
        <Toggle label="Logarithmic y axis on the reflectivity plot" off="Linear" on="Log" checked={scale === 'log'} onChange={checked => setScale(checked ? 'log' : 'linear')} />
      </div>
      <ReflectivityPlot {...reflectivity} scale={scale} />
      <div className="sld-row">
        {below.map(chart => <SldChart key={chart.title} {...chart} />)}
      </div>
    </div>
  );
}
