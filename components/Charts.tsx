import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import { SimulationNode } from '../types';

interface Props {
  nodes: SimulationNode[];
}

const Charts: React.FC<Props> = ({ nodes }) => {
  const data = nodes.map(n => ({
    ...n,
    depth: Math.abs(n.z)
  }));

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 h-full w-full">
      {/* Theta Profile */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col h-full min-h-[350px]">
        <h3 className="text-sm font-semibold text-slate-700 mb-2 shrink-0">Water Content (θ) Profile</h3>
        <div className="flex-1 w-full min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              layout="vertical"
              data={data}
              margin={{ top: 10, right: 30, left: 20, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis 
                type="number" 
                domain={[0, 0.5]} 
                dataKey="theta" 
                stroke="#64748b" 
                label={{ value: 'θ (cm³/cm³)', position: 'insideBottomRight', offset: -10, fill: '#64748b', fontSize: 12 }} 
                tick={{ fill: '#64748b' }}
              />
              <YAxis 
                type="number" 
                dataKey="depth" 
                reversed={true} 
                stroke="#64748b"
                label={{ value: 'Depth (cm)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 12 }}
                tick={{ fill: '#64748b' }}
              />
              <Tooltip 
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                itemStyle={{ color: '#3b82f6' }}
                labelStyle={{ color: '#64748b' }}
                formatter={(value: number) => value.toFixed(3)}
              />
              <Line 
                type="monotone" 
                dataKey="theta" 
                stroke="#3b82f6" 
                strokeWidth={2} 
                dot={false} 
                isAnimationActive={false} 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pressure Head Profile */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col h-full min-h-[350px]">
        <h3 className="text-sm font-semibold text-slate-700 mb-2 shrink-0">Pressure Head (h) Profile</h3>
        <div className="flex-1 w-full min-h-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              layout="vertical"
              data={data}
              margin={{ top: 10, right: 30, left: 20, bottom: 20 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis 
                type="number" 
                domain={[-100, 10]} 
                dataKey="h" 
                stroke="#64748b"
                label={{ value: 'h (cm)', position: 'insideBottomRight', offset: -10, fill: '#64748b', fontSize: 12 }}
                tick={{ fill: '#64748b' }}
              />
              <YAxis 
                type="number" 
                dataKey="depth" 
                reversed={true} 
                stroke="#64748b"
                label={{ value: 'Depth (cm)', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 12 }}
                tick={{ fill: '#64748b' }}
              />
              <ReferenceLine x={0} stroke="#ef4444" strokeDasharray="3 3" />
              <Tooltip 
                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', color: '#1e293b', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                itemStyle={{ color: '#10b981' }}
                labelStyle={{ color: '#64748b' }}
                formatter={(value: number) => value.toFixed(1)}
              />
              <Line 
                type="monotone" 
                dataKey="h" 
                stroke="#10b981" 
                strokeWidth={2} 
                dot={false} 
                isAnimationActive={false} 
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Charts;