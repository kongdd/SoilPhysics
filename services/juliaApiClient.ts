import { SimulationNode, SoilParams } from '../types';

const API_URL = 'http://localhost:8080/step';

export const fetchSimulationStep = async (
  currentNodes: SimulationNode[],
  params: SoilParams,
  dt: number,
  dz: number,
  boundaryFlux: number
): Promise<SimulationNode[]> => {
  try {
    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        nodes: currentNodes,
        params: params,
        dt: dt,
        dz: dz,
        boundaryFlux: boundaryFlux
      }),
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.nodes;
  } catch (error) {
    console.error("Failed to connect to Julia backend:", error);
    throw error;
  }
};