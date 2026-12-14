import express from "express";
import { GoogleGenAI, Type } from "@google/genai";

const app = express();
app.use(express.json());
app.use(express.static("public"));

const ai = new GoogleGenAI({ apiKey: "PASTE_YOUR_API_KEY_HERE" });

const MODELS = ["gemini-3.5-flash-lite", "gemini-4-neon", "gemini-4-hydrogen"];

const studyKitSchema = {
  type: Type.OBJECT,
  properties: {
    summary: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "5 clear bullet points summarizing the core concepts."
    },
    keyTerms: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          definition: { type: Type.STRING }
        },
        required: ["term", "definition"]
      },
      description: "3 to 4 important terms with simple 1-sentence definitions."
    },
    quiz: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Exactly 4 multiple-choice options."
          },
          correctIndex: {
            type: Type.INTEGER,
            description: "Zero-based index (0 to 3) of the correct option."
          },
          explanation: {
            type: Type.STRING,
            description: "Brief 1-sentence explanation of why the answer is correct."
          }
        },
        required: ["question", "options", "correctIndex", "explanation"]
      },
      description: "3 multiple-choice questions matching the requested difficulty."
    }
  },
  required: ["summary", "keyTerms", "quiz"]
};

async function generateStructuredKit(prompt) {
  let lastError;
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: studyKitSchema
        }
      });
      return JSON.parse(response.text);
    } catch (err) {
      lastError = err;
      console.warn(`Model ${model} failed (${err.status || err.message}), trying next...`);
    }
  }
  throw lastError;
}

app.post("/api/study-kit", async (req, res) => {
  const { notes, difficulty } = req.body;

  if (!notes || !notes.trim()) {
    return res.status(400).json({ error: "Please paste some study material first." });
  }

  try {
    const prompt = `Analyze the following study material and generate a ${difficulty}-level study kit.\n\nStudy Material:\n${notes}`;
    const kit = await generateStructuredKit(prompt);
    res.json({ kit });
  } catch (err) {
    console.error("Generation error:", err);
    res.status(500).json({ error: err.message || "Failed to generate study kit." });
  }
});

app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});