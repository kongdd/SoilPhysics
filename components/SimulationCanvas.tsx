import React, { useRef, useEffect, useState } from 'react';
import { SimulationNode, SoilParams } from '../types';

interface Props {
  nodes: SimulationNode[];
  soilParams?: SoilParams;
}

const SimulationCanvas: React.FC<Props> = ({ nodes, soilParams }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState({ width: 120, height: 500 });

  // Handle resizing to fit the container perfectly
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight
        });
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = dimensions;
    
    // Configuration
    const TOP_OFFSET = 30; // Space for the 0cm label at the top
    const BOTTOM_OFFSET = 10;
    const DRAW_HEIGHT = height - TOP_OFFSET - BOTTOM_OFFSET;
    
    // Handle High DPI displays
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Clear and set background
    ctx.clearRect(0, 0, width, height);
    
    // Fallback if no nodes
    if (!nodes || nodes.length === 0) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "14px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("No Data", width/2, height/2);
        return;
    }

    const nodeHeight = DRAW_HEIGHT / nodes.length;

    const minTheta = soilParams?.theta_r || 0.05;
    const maxTheta = soilParams?.theta_s || 0.43;
    const range = maxTheta - minTheta || 0.1;

    // Draw Nodes
    nodes.forEach((node, index) => {
      const y = TOP_OFFSET + index * nodeHeight;
      
      // Soil Background (Sand color)
      ctx.fillStyle = '#f3e5d0'; // Lighter sand color for light theme
      ctx.fillRect(0, y, width, nodeHeight);

      // Water Content Overlay
      const theta = isNaN(node.theta) ? minTheta : node.theta;
      const normalized = (theta - minTheta) / range;
      const saturation = Math.max(0, Math.min(1, normalized));
      
      let visualOpacity = saturation * 0.9 + 0.1; 
      if (saturation < 0.05) visualOpacity = 0.05;
      if (isNaN(visualOpacity)) visualOpacity = 0;

      // Blue overlay
      ctx.fillStyle = `rgba(37, 99, 235, ${visualOpacity * saturation})`; 
      ctx.fillRect(0, y, width, nodeHeight);
    });

    // Draw Ticks & Labels
    ctx.strokeStyle = '#64748b'; // slate-500
    ctx.fillStyle = '#475569'; // slate-600
    ctx.font = '11px sans-serif';
    ctx.textBaseline = 'middle'; 
    ctx.textAlign = 'right';

    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
        const y = TOP_OFFSET + (i / 5) * DRAW_HEIGHT;
        const depth = (i / 5) * 100;
        
        // Tick line
        ctx.moveTo(width - 8, y);
        ctx.lineTo(width, y);
        
        // Label
        ctx.fillText(`${depth}cm`, width - 12, y);
    }
    ctx.stroke();
    
    // Draw Surface Water (Ponding)
    if (nodes[0] && nodes[0].h > 0) {
        const pondingHeightPx = Math.min(nodes[0].h * 5, TOP_OFFSET); 
        const waterY = TOP_OFFSET - pondingHeightPx;
        
        ctx.fillStyle = 'rgba(59, 130, 246, 0.6)'; 
        ctx.fillRect(0, waterY, width, pondingHeightPx);
        
        ctx.beginPath();
        ctx.moveTo(0, waterY);
        ctx.lineTo(width, waterY);
        ctx.strokeStyle = '#3b82f6'; 
        ctx.stroke();
    }

  }, [nodes, dimensions, soilParams]);

  return (
    <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col h-full">
        <h3 className="text-sm font-semibold text-slate-700 mb-2 shrink-0 flex justify-between items-center">
            <span>Soil Column</span>
            {nodes[0] && nodes[0].h > 0 && (
                <span className="text-xs font-mono text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    Ponding: {nodes[0].h.toFixed(1)}cm
                </span>
            )}
        </h3>
        <div className="flex-1 relative w-full border border-slate-100 bg-slate-50 rounded overflow-hidden" ref={containerRef}>
            <canvas ref={canvasRef} className="block" />
        </div>
    </div>
  );
};

export default SimulationCanvas;