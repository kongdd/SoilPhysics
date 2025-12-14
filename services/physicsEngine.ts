import { SoilParams, SimulationNode } from '../types';

// Van Genuchten Model Helper Functions
const calculateSe = (h: number, alpha: number, n: number): number => {
  if (isNaN(h)) return 0;
  if (h >= 0) return 1.0;
  const m = 1 - 1 / n;
  const ah = Math.abs(alpha * h);
  return Math.pow(1 + Math.pow(ah, n), -m);
};

const calculateTheta = (h: number, params: SoilParams): number => {
  const Se = calculateSe(h, params.alpha, params.n);
  return params.theta_r + (params.theta_s - params.theta_r) * Se;
};

// Inverse Van Genuchten: Calculate h from theta
// h = - (1/alpha) * ( Se^(-1/m) - 1 )^(1/n)
export const calculatePressureHead = (theta: number, params: SoilParams): number => {
  // Clamp theta
  if (theta >= params.theta_s) return 0; // Saturated
  if (theta <= params.theta_r + 1e-4) return -10000; // Very dry (limit)

  const m = 1 - 1 / params.n;
  const Se = (theta - params.theta_r) / (params.theta_s - params.theta_r);
  
  // Safety check for Se
  if (Se <= 0) return -10000;
  if (Se >= 1) return 0;

  const term1 = Math.pow(Se, -1 / m);
  const term2 = Math.pow(term1 - 1, 1 / params.n);
  
  return -term2 / params.alpha;
};

const calculateK = (h: number, params: SoilParams): number => {
  const Se = calculateSe(h, params.alpha, params.n);
  const m = 1 - 1 / params.n;
  const term = 1 - Math.pow(Se, 1 / m);
  // Protect against negative base in pow
  const safeTerm = Math.max(0, 1 - Math.pow(term, m));
  const term2 = Math.pow(safeTerm, 2);
  // Ensure K is never truly 0. 
  return Math.max(1e-9, params.Ksat * Math.pow(Se, 0.5) * term2);
};

const calculateC = (h: number, params: SoilParams): number => {
  // Prevent C from being 0 in saturation (Pseudo-compressibility)
  if (h >= 0) return 1e-4; 
  if (isNaN(h)) return 1e-4;
  
  const m = 1 - 1 / params.n;
  const ah = Math.abs(params.alpha * h);
  const num = params.alpha * m * params.n * (params.theta_s - params.theta_r) * Math.pow(ah, params.n - 1);
  const den = Math.pow(1 + Math.pow(ah, params.n), m + 1);
  
  return Math.max(1e-6, num / den); 
};

// Initialize Simulation Grid
export const initializeGrid = (depth: number, dz: number, params: SoilParams, initialH: number): SimulationNode[] => {
  const nodes: SimulationNode[] = [];
  const steps = Math.ceil(depth / dz);
  for (let i = 0; i <= steps; i++) {
    const z = -i * dz;
    nodes.push({
      z,
      h: initialH, 
      theta: calculateTheta(initialH, params),
      K: calculateK(initialH, params)
    });
  }
  return nodes;
};

// Simulation Step using Finite Difference Method (Explicit)
export const stepSimulation = (
  currentNodes: SimulationNode[],
  params: SoilParams,
  dt: number,
  dz: number,
  boundaryFlux: number // Infiltration rate at surface (cm/hr)
): SimulationNode[] => {
  const n = currentNodes.length;
  const nextNodes = currentNodes.map(node => ({ ...node }));
  
  const h_new = new Float64Array(n);

  for (let i = 0; i < n; i++) {
    const node = currentNodes[i];
    let h_current = node.h;
    
    // Check for stability issues
    if (isNaN(h_current)) h_current = -1000;

    const C = calculateC(h_current, params);
    
    // Fluxes (positive downwards)
    let q_in = 0;
    let q_out = 0;

    // --- Top Flux (Input) ---
    if (i === 0) {
        q_in = boundaryFlux;
        
        if (h_current >= 0) {
            const nodeBelow = currentNodes[1];
            const h_below = isNaN(nodeBelow.h) ? -100 : nodeBelow.h;
            
            const K_surface = calculateK(h_current, params); 
            const infiltrationCapacity = K_surface * ((h_current - h_below)/dz + 1);
            
            q_in = Math.min(boundaryFlux, Math.max(0, infiltrationCapacity));
        }
    } else {
      const nodeAbove = currentNodes[i - 1];
      const h_above = isNaN(nodeAbove.h) ? h_current : nodeAbove.h;

      // Arithmetic Mean for K
      const K_interface = (node.K + nodeAbove.K) / 2;
      
      const dh_dz = (h_above - h_current) / dz; 
      q_in = K_interface * (dh_dz + 1);
    }

    // --- Bottom Flux (Output) ---
    if (i === n - 1) {
      // Free Drainage
      q_out = node.K; 
    } else {
      const nodeBelow = currentNodes[i + 1];
      const h_below = isNaN(nodeBelow.h) ? h_current : nodeBelow.h;
      
      const K_interface = (node.K + nodeBelow.K) / 2;
      const dh_dz = (h_current - h_below) / dz;
      q_out = K_interface * (dh_dz + 1);
    }

    const div_q = (q_in - q_out) / dz;
    let dh = (div_q / C) * dt;

    // --- STABILITY CLAMPING ---
    if (isNaN(dh)) dh = 0;
    
    const MAX_DH = 50.0; 
    if (dh > MAX_DH) dh = MAX_DH;
    if (dh < -MAX_DH) dh = -MAX_DH;

    h_new[i] = h_current + dh;

    // Absolute Limits
    if (h_new[i] < -1e5) h_new[i] = -1e5;
    if (i === 0 && h_new[i] > 15) h_new[i] = 15;
  }

  // Update State
  for (let i = 0; i < n; i++) {
    nextNodes[i].h = h_new[i];
    nextNodes[i].theta = calculateTheta(nextNodes[i].h, params);
    nextNodes[i].K = calculateK(nextNodes[i].h, params);
  }

  return nextNodes;
};