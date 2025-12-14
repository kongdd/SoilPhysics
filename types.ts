export enum SoilType {
  SAND = 'Sand',
  LOAM = 'Loam',
  CLAY = 'Clay'
}

export interface SoilParams {
  name: string;
  Ksat: number; // Saturated hydraulic conductivity (cm/hr)
  theta_s: number; // Saturated water content
  theta_r: number; // Residual water content
  alpha: number; // Van Genuchten parameter (1/cm)
  n: number; // Van Genuchten parameter (dimensionless)
}

export interface SimulationNode {
  z: number; // Depth (cm)
  h: number; // Pressure head (cm)
  theta: number; // Water content (volumetric)
  K: number; // Conductivity at current state
}

export interface SimulationState {
  nodes: SimulationNode[];
  time: number; // Current simulation time (hours)
  totalInfiltration: number; // cm
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  isCodeExplanation?: boolean;
}