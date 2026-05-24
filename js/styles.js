/* Color ramps + classification. */

export const RAMPS = {
  viridis:  ["#440154","#482878","#3e4989","#31688e","#26828e","#1f9e89","#35b779","#6ece58","#b5de2b","#fde725"],
  plasma:   ["#0d0887","#41049d","#6a00a8","#8f0da4","#b12a90","#cc4778","#e16462","#f2844b","#fca636","#f0f921"],
  magma:    ["#000004","#180f3d","#440f76","#721f81","#9e2f7f","#cd4071","#f1605d","#fd9668","#feca8d","#fcfdbf"],
  inferno:  ["#000004","#1b0c41","#4a0c6b","#781c6d","#a52c60","#cf4446","#ed6925","#fb9b06","#f7d13d","#fcffa4"],
  blues:    ["#f7fbff","#deebf7","#c6dbef","#9ecae1","#6baed6","#4292c6","#2171b5","#08519c","#08306b"],
  reds:     ["#fff5f0","#fee0d2","#fcbba1","#fc9272","#fb6a4a","#ef3b2c","#cb181d","#a50f15","#67000d"],
  greens:   ["#f7fcf5","#e5f5e0","#c7e9c0","#a1d99b","#74c476","#41ab5d","#238b45","#006d2c","#00441b"],
  oranges:  ["#fff5eb","#fee6ce","#fdd0a2","#fdae6b","#fd8d3c","#f16913","#d94801","#a63603","#7f2704"],
  purples:  ["#fcfbfd","#efedf5","#dadaeb","#bcbddc","#9e9ac8","#807dba","#6a51a3","#54278f","#3f007d"],
  ylgnbu:   ["#ffffd9","#edf8b1","#c7e9b4","#7fcdbb","#41b6c4","#1d91c0","#225ea8","#253494","#081d58"],
  ylorrd:   ["#ffffcc","#ffeda0","#fed976","#feb24c","#fd8d3c","#fc4e2a","#e31a1c","#bd0026","#800026"],
  rdylbu:   ["#a50026","#d73027","#f46d43","#fdae61","#fee090","#e0f3f8","#abd9e9","#74add1","#4575b4","#313695"],
  rdylgn:   ["#a50026","#d73027","#f46d43","#fdae61","#fee08b","#d9ef8b","#a6d96a","#66bd63","#1a9850","#006837"],
  spectral: ["#9e0142","#d53e4f","#f46d43","#fdae61","#fee08b","#e6f598","#abdda4","#66c2a5","#3288bd","#5e4fa2"],
  set2:     ["#66c2a5","#fc8d62","#8da0cb","#e78ac3","#a6d854","#ffd92f","#e5c494","#b3b3b3"],
};

export const SCHEME_KIND = {
  viridis: "sequential", plasma: "sequential", magma: "sequential", inferno: "sequential",
  blues: "sequential", reds: "sequential", greens: "sequential", oranges: "sequential", purples: "sequential",
  ylgnbu: "sequential", ylorrd: "sequential",
  rdylbu: "diverging", rdylgn: "diverging", spectral: "diverging",
  set2: "categorical",
};

export function classify(values, method, classes) {
  const nums = values.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (!nums.length) return { breaks: [], min: 0, max: 1 };
  const sorted = [...nums].sort((a, b) => a - b);
  const min = sorted[0], max = sorted[sorted.length - 1];
  if (min === max) return { breaks: [min, max], min, max };
  const breaks = [min];
  if (method === "quantile") {
    for (let i = 1; i < classes; i++) {
      const q = (i / classes) * (sorted.length - 1);
      const lo = Math.floor(q), hi = Math.ceil(q);
      breaks.push(sorted[lo] + (sorted[hi] - sorted[lo]) * (q - lo));
    }
  } else if (method === "equal-interval" || method === "linear") {
    for (let i = 1; i < classes; i++) {
      breaks.push(min + ((max - min) * i) / classes);
    }
  }
  breaks.push(max);
  return { breaks, min, max };
}

export function colorFor(value, ramp, breaks) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "#666";
  if (!breaks.length) return ramp[Math.floor(ramp.length / 2)];
  const min = breaks[0], max = breaks[breaks.length - 1];
  if (max === min) return ramp[Math.floor(ramp.length / 2)];
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const i = Math.min(ramp.length - 1, Math.floor(t * (ramp.length - 1)));
  return ramp[i];
}

export function categoricalColor(value, ramp, mapping) {
  const key = String(value);
  if (mapping.has(key)) return mapping.get(key);
  const c = ramp[mapping.size % ramp.length];
  mapping.set(key, c);
  return c;
}

export function sizeFor(value, breaks, minSize, maxSize) {
  if (value === null || value === undefined || !Number.isFinite(value)) return minSize;
  const min = breaks[0], max = breaks[breaks.length - 1];
  if (max === min) return (minSize + maxSize) / 2;
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  // sqrt scale — area proportional to value
  return minSize + (maxSize - minSize) * Math.sqrt(t);
}
