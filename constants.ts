import { SoilParams, SoilType } from './types';

// Standard Van Genuchten parameters
export const SOIL_PRESETS: Record<SoilType, SoilParams> = {
  [SoilType.SAND]: {
    name: 'Sand',
    Ksat: 29.7,
    theta_s: 0.43,
    theta_r: 0.045,
    alpha: 0.145,
    n: 2.68
  },
  [SoilType.LOAM]: {
    name: 'Loam',
    Ksat: 1.04,
    theta_s: 0.43,
    theta_r: 0.078,
    alpha: 0.036,
    n: 1.56
  },
  [SoilType.CLAY]: {
    name: 'Clay',
    Ksat: 0.2, // increased slightly for visualization purposes
    theta_s: 0.38,
    theta_r: 0.068,
    alpha: 0.008,
    n: 1.09
  }
};

export const EXAMPLE_JULIA_CODE = `using DifferentialEquations
using Plots

# 1. Van Genuchten-Mualem Functions
function Se(h, α, n)
    h >= 0 && return 1.0
    return (1 + (α * abs(h))^n)^-(1 - 1/n)
end

function K(h, Ks, α, n)
    s = Se(h, α, n)
    m = 1 - 1/n
    return Ks * s^0.5 * (1 - (1 - s^(1/m))^m)^2
end

function C(h, α, n, θs, θr)
    # Pseudo-compressibility for saturation to avoid singularity
    h >= 0 && return 1e-5 
    m = 1 - 1/n
    num = α * m * n * (θs - θr) * (α * abs(h))^(n-1)
    den = (1 + (α * abs(h))^n)^(m+1)
    return max(1e-6, num / den)
end

# 2. Richards Equation (Pressure Head Form)
function richards_eq!(dh, h, p, t)
    Ks, α, n, θs, θr, dz, q_rain = p
    N = length(h)
    
    for i in 1:N
        # Current state
        h_val = h[i]
        Cap = C(h_val, α, n, θs, θr)
        
        # --- Flux In (Top/Above) ---
        if i == 1
            # Surface Boundary Condition
            # Check for ponding to limit infiltration by capacity
            if h_val >= 0
                k_surf = K(h_val, Ks, α, n)
                # Gradient approx between node 1 and 2
                grad = (h_val - h[2]) / dz
                infilt_cap = k_surf * (grad + 1)
                q_in = min(q_rain, infilt_cap)
            else
                q_in = q_rain
            end
        else
            h_above = h[i-1]
            # Arithmetic Mean for K (stable for infiltration fronts)
            K_avg = (K(h_val, Ks, α, n) + K(h_above, Ks, α, n)) / 2
            grad = (h_above - h_val) / dz
            q_in = K_avg * (grad + 1)
        end
        
        # --- Flux Out (Bottom/Below) ---
        if i == N
            # Free Drainage (Unit Gradient) Boundary
            q_out = K(h_val, Ks, α, n)
        else
            h_below = h[i+1]
            K_avg = (K(h_val, Ks, α, n) + K(h_below, Ks, α, n)) / 2
            grad = (h_val - h_below) / dz
            q_out = K_avg * (grad + 1)
        end
        
        # Continuity Equation: C * dh/dt = -dq/dz
        dh[i] = (q_in - q_out) / (dz * Cap)
    end
end

# 3. Solver Setup & Execution

# Soil Parameters (e.g., Sand)
params = (
    Ks = 29.7,   # cm/hr
    α = 0.145,   # 1/cm
    n = 2.68,
    θs = 0.43,
    θr = 0.045,
    dz = 1.0,    # Spatial discretization step (cm)
    q_rain = 10.0 # Rainfall intensity (cm/hr)
)

# Domain Setup
depth = 100.0
N = Int(depth / params.dz)

# Initial Condition: Uniformly dry soil (h = -200 cm)
h0 = fill(-200.0, N)

# Time Span: Simulate 2 hours
tspan = (0.0, 2.0)

# Define ODE Problem
# We pass parameters as a tuple
p_tuple = (params.Ks, params.α, params.n, params.θs, params.θr, params.dz, params.q_rain)
prob = ODEProblem(richards_eq!, h0, tspan, p_tuple)

# Solve
# Using Rodas5: A Rosenbrock method optimized for stiff equations like Richards Eq
println("Solving ODE...")
sol = solve(prob, Rodas5(), reltol=1e-4, abstol=1e-4)

# 4. Visualization
plot(sol, vars=[1, Int(N/2), N], 
     label=["Surface" "Middle" "Bottom"], 
     xlabel="Time (hr)", 
     ylabel="Pressure Head (cm)",
     title="Soil Water Dynamics")
`;