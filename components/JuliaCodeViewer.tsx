import React, { useState, useMemo } from 'react';
import { EXAMPLE_JULIA_CODE } from '../constants';
import { Code, MessageSquare, Terminal } from 'lucide-react';

interface Props {
  onAskQuestion: (codeSnippet: string) => void;
}

const SERVER_TEMPLATE = `# Run this in Julia to start the backend server
using Genie, Genie.Renderer.Json, JSON
using DifferentialEquations
# ... include your solver logic here ...

# API to receive frontend state and return next step
route("/step", method = POST) do
  payload = jsonpayload()
  
  # Extract params from frontend
  nodes = payload["nodes"]
  params = payload["params"]
  dt = payload["dt"]
  flux = payload["boundaryFlux"]
  
  # --- CALL YOUR SOLVER HERE ---
  # result_nodes = my_solver_step(nodes, params, dt, flux)
  
  # For demo: just echoing with dummy physics
  # In reality: Update 'h', recalculate 'theta' and 'K'
  result_nodes = deepcopy(nodes)
  
  # Return JSON
  json(Dict("nodes" => result_nodes))
end

Genie.config.run_as_server = true
Genie.config.cors_headers["Access-Control-Allow-Origin"] = "*"
Genie.config.cors_headers["Access-Control-Allow-Headers"] = "Content-Type"
Genie.config.cors_headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"

up(8080, async=false)`;

// GitHub Light Theme Colors
const HighlightedCode: React.FC<{ code: string }> = ({ code }) => {
  const highlighted = useMemo(() => {
    const tokens = [];
    const regex = /(#.*)|(\b(?:function|end|if|else|elseif|return|using|for|in|while|const|local|global|struct|begin|do|try|catch)\b)|(\b(?:true|false|nothing)\b)|(\b\d+(?:\.\d+)?\b)|(".*?")|([(){}[\].,;=<>!&|*+/-]+)|(\b[A-Z]\w*\b)|(\w+)/g;
    
    let lastIndex = 0;
    let match;
    
    while ((match = regex.exec(code)) !== null) {
        if (match.index > lastIndex) {
            tokens.push(<span key={lastIndex} className="text-[#24292e]">{code.slice(lastIndex, match.index)}</span>);
        }
        
        const [full, comment, keyword, bool, number, string, operator, type, identifier] = match;
        const key = match.index;

        if (comment) {
            tokens.push(<span key={key} className="text-[#6a737d] italic">{comment}</span>);
        } else if (keyword) {
            tokens.push(<span key={key} className="text-[#d73a49] font-semibold">{keyword}</span>);
        } else if (bool) {
             tokens.push(<span key={key} className="text-[#005cc5]">{bool}</span>);
        } else if (number) {
            tokens.push(<span key={key} className="text-[#005cc5]">{number}</span>);
        } else if (string) {
            tokens.push(<span key={key} className="text-[#032f62]">{string}</span>);
        } else if (operator) {
            tokens.push(<span key={key} className="text-[#d73a49]">{operator}</span>);
        } else if (type) {
            tokens.push(<span key={key} className="text-[#6f42c1]">{type}</span>);
        } else {
             // Function calls
             if (code[match.index + full.length] === '(') {
                 tokens.push(<span key={key} className="text-[#6f42c1]">{identifier}</span>);
             } else {
                 tokens.push(<span key={key} className="text-[#24292e]">{identifier}</span>);
             }
        }
        
        lastIndex = regex.lastIndex;
    }
    
    if (lastIndex < code.length) {
        tokens.push(<span key={lastIndex} className="text-[#24292e]">{code.slice(lastIndex)}</span>);
    }
    
    return tokens;
  }, [code]);

  return <>{highlighted}</>;
};

const JuliaCodeViewer: React.FC<Props> = ({ onAskQuestion }) => {
  const [viewMode, setViewMode] = useState<'ALGORITHM' | 'SERVER'>('ALGORITHM');

  return (
    <div className="flex flex-col h-full bg-white rounded-lg border border-slate-200 overflow-hidden shadow-sm">
      <div className="bg-slate-50 p-3 border-b border-slate-200 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="p-1 bg-purple-100 rounded">
            {viewMode === 'ALGORITHM' ? <Code size={16} className="text-purple-600" /> : <Terminal size={16} className="text-green-600" />}
          </div>
          <span className="font-mono text-sm text-slate-700">
             {viewMode === 'ALGORITHM' ? 'solver_logic.jl' : 'server_interface.jl'}
          </span>
        </div>
        
        <div className="flex gap-2">
            <button 
              onClick={() => setViewMode('ALGORITHM')}
              className={`text-xs px-2 py-1 rounded transition-colors ${viewMode === 'ALGORITHM' ? 'bg-white border border-slate-300 text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Algorithm
            </button>
            <button 
              onClick={() => setViewMode('SERVER')}
              className={`text-xs px-2 py-1 rounded transition-colors ${viewMode === 'SERVER' ? 'bg-white border border-slate-300 text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              Server Setup
            </button>
        </div>

        <button 
          onClick={() => onAskQuestion(viewMode === 'ALGORITHM' ? "Explain how this Julia code solves the Richards Equation." : "How do I set up the Genie.jl server?")}
          className="text-xs flex items-center gap-1 bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded transition-colors shadow-sm"
        >
          <MessageSquare size={12} />
          Explain
        </button>
      </div>
      <div className="flex-1 overflow-auto p-4 bg-[#f6f8fa] border-t border-slate-100">
        <pre className="text-xs font-mono leading-relaxed">
          <code>
            <HighlightedCode code={viewMode === 'ALGORITHM' ? EXAMPLE_JULIA_CODE : SERVER_TEMPLATE} />
          </code>
        </pre>
      </div>
    </div>
  );
};

export default JuliaCodeViewer;