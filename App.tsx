import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SOIL_PRESETS } from './constants';
import { SoilType, SimulationNode, SoilParams } from './types';
import { initializeGrid, stepSimulation, calculatePressureHead } from './services/physicsEngine';
import { fetchSimulationStep } from './services/juliaApiClient';
import SimulationCanvas from './components/SimulationCanvas';
import Charts from './components/Charts';
import JuliaCodeViewer from './components/JuliaCodeViewer';
import GeminiTutor from './components/GeminiTutor';
import { Play, Pause, RotateCcw, Droplets, Info, Cpu, Server, AlertCircle, Sliders, Settings2 } from 'lucide-react';

const App: React.FC = () => {
  // State
  const [activePreset, setActivePreset] = useState<SoilType | 'Custom'>(SoilType.SAND);
  const [params, setParams] = useState<SoilParams>(SOIL_PRESETS[SoilType.SAND]);
  
  // Initial Water Content (theta_0)
  const [initialTheta, setInitialTheta] = useState(0.10);

  const [rainfall, setRainfall] = useState(10.0); // cm/hr
  const [isRunning, setIsRunning] = useState(false);
  const [time, setTime] = useState(0);
  const [nodes, setNodes] = useState<SimulationNode[]>([]);
  const [useBackend, setUseBackend] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  
  // Refs for simulation loop
  const requestRef = useRef<number | null>(null);
  const paramsRef = useRef(SOIL_PRESETS[SoilType.SAND]);
  const nodesRef = useRef<SimulationNode[]>([]);
  const timeRef = useRef(0);
  const lastRenderTimeRef = useRef(0);
  const processingRef = useRef(false); 
  
  // Constant height to sync the Chart grid and the Soil Column canvas container
  const VISUALIZATION_HEIGHT = 550;

  // Sync params state to ref for the physics engine
  useEffect(() => {
    paramsRef.current = params;
  }, [params]);
  
  // Initialize
  useEffect(() => {
    resetSimulation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount

  const handlePresetChange = (type: SoilType) => {
    setActivePreset(type);
    const newParams = SOIL_PRESETS[type];
    setParams(newParams);
    
    // Set a reasonable default initial theta for the new soil type (e.g. midway between theta_r and theta_s, or just low)
    const newInitialTheta = newParams.theta_r + 0.05;
    setInitialTheta(newInitialTheta);
    
    resetSimulationWithParams(newParams, newInitialTheta);
  };

  const handleParamChange = (key: keyof SoilParams, value: number) => {
    setActivePreset('Custom');
    setParams(prev => ({
        ...prev,
        [key]: value
    }));
    // Live update for parameters does not reset simulation automatically
  };

  const handleInitialThetaChange = (val: number) => {
    setInitialTheta(val);
    // Changing initial condition MUST reset the simulation
    resetSimulationWithParams(params, val);
  };

  const resetSimulation = () => {
    resetSimulationWithParams(params, initialTheta);
  };

  const resetSimulationWithParams = (p: SoilParams, theta0: number) => {
    paramsRef.current = p;
    
    // Calculate initial Pressure Head (h) from Initial Theta (theta0)
    // If theta0 is not provided, use state
    const targetTheta = theta0;
    const initialH = calculatePressureHead(targetTheta, p);

    // 100cm depth, 2cm discretization
    const initialNodes = initializeGrid(100, 2, p, initialH); 
    setNodes(initialNodes);
    nodesRef.current = initialNodes;
    timeRef.current = 0;
    setTime(0);
    setIsRunning(false);
    setBackendError(null);
    processingRef.current = false;
  };

  const updateSimulation = useCallback(async () => {
    if (!isRunning) return;

    const dt = 0.0002; 
    const dz = 2.0; 
    
    // --- MODE 1: Julia Backend (Async) ---
    if (useBackend) {
      if (processingRef.current) return;
      
      processingRef.current = true;
      try {
        const newNodes = await fetchSimulationStep(
          nodesRef.current,
          paramsRef.current,
          dt * 50, 
          dz,
          rainfall
        );
        
        nodesRef.current = newNodes;
        timeRef.current += dt * 50;
        setNodes(nodesRef.current);
        setTime(timeRef.current);
        setBackendError(null);
        
        if (isRunning) {
            requestRef.current = requestAnimationFrame(updateSimulation);
        }
      } catch (err) {
        setIsRunning(false);
        setBackendError("连接失败。请检查 Julia 服务器是否在 8080 端口运行。");
        console.error(err);
      } finally {
        processingRef.current = false;
      }
      return;
    }

    // --- MODE 2: Client-side TS Engine ---
    const stepsPerFrame = 50; 
    
    for(let i=0; i<stepsPerFrame; i++) {
        nodesRef.current = stepSimulation(
          nodesRef.current,
          paramsRef.current,
          dt,
          dz,
          rainfall
        );
    }
    timeRef.current += dt * stepsPerFrame;
    
    const now = performance.now();
    if (now - lastRenderTimeRef.current > 33) {
        setNodes(nodesRef.current);
        setTime(timeRef.current);
        lastRenderTimeRef.current = now;
    }
    
    requestRef.current = requestAnimationFrame(updateSimulation);
  }, [isRunning, rainfall, useBackend]);

  useEffect(() => {
    if (isRunning) {
      requestRef.current = requestAnimationFrame(updateSimulation);
    } else {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isRunning, updateSimulation]);

  const togglePlay = () => setIsRunning(!isRunning);

  return (
    <div className="h-screen bg-slate-50 text-slate-900 flex flex-col font-sans overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg shadow-md shadow-blue-500/20">
            <Droplets className="text-white" size={20} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">
              SoilFlow Simulator
            </h1>
            <div className="flex items-center gap-4 text-[10px] text-slate-500 mt-0.5">
               <button 
                 onClick={() => { setIsRunning(false); setUseBackend(false); }}
                 className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${!useBackend ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium' : 'border-slate-200 hover:bg-slate-50'}`}
               >
                  <Cpu size={10} /> Local TS
               </button>
               <button 
                 onClick={() => { setIsRunning(false); setUseBackend(true); }}
                 className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${useBackend ? 'bg-purple-50 border-purple-200 text-purple-700 font-medium' : 'border-slate-200 hover:bg-slate-50'}`}
               >
                  <Server size={10} /> Julia Backend
               </button>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {backendError && (
             <div className="flex items-center gap-2 text-red-600 text-xs bg-red-50 px-3 py-1 rounded border border-red-200">
                <AlertCircle size={14} />
                {backendError}
             </div>
          )}
          
          <div className="hidden md:flex flex-col items-end mr-4">
            <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Simulation Time</span>
            <span className="font-mono text-lg text-blue-600 leading-none">{time.toFixed(3)} hrs</span>
          </div>
          <button 
            onClick={resetSimulation}
            className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500 hover:text-slate-800"
            title="Reset"
          >
            <RotateCcw size={18} />
          </button>
          <button 
            onClick={togglePlay}
            className={`flex items-center gap-2 px-5 py-1.5 rounded-full font-semibold transition-all shadow-md ${
              isRunning 
                ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20' 
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20'
            }`}
          >
            {isRunning ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Start</>}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-hidden flex flex-col md:flex-row bg-slate-50">
        
        {/* Left Panel: Visualization & Controls */}
        <div className="flex-1 flex flex-col min-w-0 border-r border-slate-200">
          
          {/* Controls Bar - Enhanced */}
          <div className="p-4 bg-white border-b border-slate-200 flex flex-col gap-3 shrink-0 shadow-sm z-10">
            
            {/* Top Row: Presets & Rainfall */}
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Soil Type (Preset)</label>
                <div className="flex bg-slate-100 rounded-md p-0.5 border border-slate-200">
                  {Object.values(SoilType).map((type) => (
                    <button
                      key={type}
                      onClick={() => handlePresetChange(type)}
                      className={`px-3 py-1 text-xs font-medium rounded transition-all ${
                        activePreset === type ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                  {activePreset === 'Custom' && (
                     <span className="px-3 py-1 text-xs font-medium rounded bg-amber-50 text-amber-600 ring-1 ring-amber-200 shadow-sm ml-1">
                        Custom
                     </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-1 flex-1 min-w-[200px]">
                <label className="text-[10px] font-bold text-slate-500 uppercase flex justify-between">
                  <span>Rainfall Flux (cm/h)</span>
                  <span className="text-blue-600 font-mono">{rainfall}</span>
                </label>
                <input 
                  type="range" 
                  min="0" 
                  max="20" 
                  step="0.5" 
                  value={rainfall}
                  onChange={(e) => setRainfall(parseFloat(e.target.value))}
                  className="w-full accent-blue-600 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>

            {/* Bottom Row: Advanced Params */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                
                {/* Ksat */}
                <div className="flex flex-col gap-1">
                   <label className="text-[10px] font-bold text-slate-400 uppercase flex justify-between">
                     <span title="Saturated Hydraulic Conductivity">Ksat (cm/h)</span>
                     <span className="text-slate-700 font-mono text-xs">{params.Ksat.toFixed(1)}</span>
                   </label>
                   <input 
                      type="range" min="0.1" max="50" step="0.1" 
                      value={params.Ksat}
                      onChange={(e) => handleParamChange('Ksat', parseFloat(e.target.value))}
                      className="w-full accent-emerald-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                   />
                </div>

                {/* Alpha */}
                <div className="flex flex-col gap-1">
                   <label className="text-[10px] font-bold text-slate-400 uppercase flex justify-between">
                     <span title="Van Genuchten Alpha">Alpha (α)</span>
                     <span className="text-slate-700 font-mono text-xs">{params.alpha.toFixed(3)}</span>
                   </label>
                   <input 
                      type="range" min="0.001" max="0.3" step="0.001" 
                      value={params.alpha}
                      onChange={(e) => handleParamChange('alpha', parseFloat(e.target.value))}
                      className="w-full accent-purple-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                   />
                </div>

                {/* Theta S */}
                <div className="flex flex-col gap-1">
                   <label className="text-[10px] font-bold text-slate-400 uppercase flex justify-between">
                     <span title="Saturated Water Content (Porosity)">Theta S (θₛ)</span>
                     <span className="text-slate-700 font-mono text-xs">{params.theta_s.toFixed(2)}</span>
                   </label>
                   <input 
                      type="range" min="0.30" max="0.60" step="0.01" 
                      value={params.theta_s}
                      onChange={(e) => handleParamChange('theta_s', parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                   />
                </div>

                {/* Theta 0 (Initial) - Replaces Theta R for better UX */}
                <div className="flex flex-col gap-1 relative group">
                   <label className="text-[10px] font-bold text-slate-400 uppercase flex justify-between">
                     <span title="Initial Water Content (Uniform)">Initial θ (θ₀)</span>
                     <span className="text-slate-700 font-mono text-xs">{initialTheta.toFixed(3)}</span>
                   </label>
                   <input 
                      type="range" 
                      min={params.theta_r + 0.001} 
                      max={params.theta_s - 0.001} 
                      step="0.001" 
                      value={initialTheta}
                      onChange={(e) => handleInitialThetaChange(parseFloat(e.target.value))}
                      className="w-full accent-orange-500 h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                   />
                   {/* Tooltip for bounds */}
                   <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 mb-1 px-2 py-1 bg-slate-800 text-white text-[10px] rounded shadow-sm whitespace-nowrap z-50">
                     Range: {params.theta_r.toFixed(3)} - {params.theta_s.toFixed(3)}
                   </div>
                </div>

            </div>
          </div>

          {/* Visualization Area */}
          <div className="flex-1 p-6 bg-slate-50 overflow-y-auto overflow-x-hidden">
            <div className="flex flex-col lg:flex-row gap-6">
              
              {/* Soil Column */}
              <div className="flex flex-col shrink-0 mx-auto lg:mx-0 w-[140px]" style={{ height: VISUALIZATION_HEIGHT }}>
                  <SimulationCanvas 
                      nodes={nodes} 
                      soilParams={params} 
                  />
              </div>

              {/* Charts (Flexible Grid) */}
              <div className="flex-1 min-w-0" style={{ height: VISUALIZATION_HEIGHT }}>
                <Charts nodes={nodes} />
              </div>

            </div>
          </div>
        </div>

        {/* Right Panel: Code & AI - Fixed Width on Large Screens */}
        <div className="hidden md:flex md:w-[380px] lg:w-[420px] flex-col bg-white border-l border-slate-200 shadow-xl z-10">
          <div className="h-1/2 p-0 border-b border-slate-200 relative">
            <div className="absolute inset-0 p-4">
              <JuliaCodeViewer onAskQuestion={(q) => console.log(q)} /> 
            </div>
          </div>
          <div className="h-1/2 p-0 bg-slate-50 relative">
             <div className="absolute inset-0 p-4">
               <GeminiTutor />
             </div>
          </div>
        </div>

      </main>
    </div>
  );
};

export default App;