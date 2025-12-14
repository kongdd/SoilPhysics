import { GoogleGenAI } from "@google/genai";
import { EXAMPLE_JULIA_CODE } from '../constants';

// Initialize Gemini Client
// In a real app, strict error handling for missing keys is needed.
const getClient = () => {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        console.error("API_KEY not found");
        return null;
    }
    return new GoogleGenAI({ apiKey });
}

export const explainJuliaCode = async (
  query: string, 
  context?: string
): Promise<string> => {
  const client = getClient();
  if (!client) return "Error: API Key missing.";

  const systemInstruction = `
    You are an expert in Computational Soil Physics and the Julia programming language. 
    The user is viewing a web simulation of the Richards Equation for soil water movement.
    
    Your goal is to explain how the provided Julia code snippet relates to the visual simulation they are seeing.
    
    Rules:
    1. Always answer in Chinese (Simplified).
    2. Keep answers concise and educational.
    3. Use Markdown for formatting.
    4. If the user asks about the physics (e.g., "What is Ksat?"), explain it simply.
    5. If the user asks about the code, refer to specific lines in the provided Julia snippet.
    6. The Julia code provided uses DifferentialEquations.jl.
  `;

  const fullPrompt = `
    Context - The Julia Code being displayed:
    \`\`\`julia
    ${EXAMPLE_JULIA_CODE}
    \`\`\`

    User Question: ${query}
  `;

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fullPrompt,
      config: {
        systemInstruction: systemInstruction,
      }
    });

    return response.text || "抱歉，我暂时无法生成解释。";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "与 AI 专家通信时发生错误。";
  }
};