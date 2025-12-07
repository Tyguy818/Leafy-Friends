import fetch from 'node-fetch';
import axios from 'axios';

export type PlantInfo = {
  description: string;
  watering: string;
  sunlight: string;
  poisonousToHumans: string;
  poisonousToPets: string;
  scientificName: string;
  family: string;
  additionalCareTips: string;
  watering_schedule?: {
    spring_summer?: string;
    fall_winter?: string;
  };
};

const MAX_RETRIES = 3;

export async function fetchPlantInfo(plantSpecies: string): Promise<PlantInfo | null> {
  const url = 'https://api.hyperbolic.xyz/v1/chat/completions';
  const apiKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJqb2VsLmVmcmVuQGdtYWlsLmNvbSIsImlhdCI6MTczMDMyNzM3OH0.AVufIZJUcziSHJ36yTbcX1lwd5_7xVPXvYVy5rzs6Nk';

  // Split into system and user messages
  const systemPrompt = `You are an expert botanist and horticulturist with 20+ years of experience in plant care. You provide accurate, science-based plant care advice.

CRITICAL KNOWLEDGE - Watering frequencies by plant type:
- SUCCULENTS (Snake Plant, Aloe, ZZ Plant, Jade, Cacti): Every 2-4 weeks in summer, 4-6 weeks in winter
- TROPICAL (Pothos, Monstera, Philodendron): Every 5-7 days in summer, 7-10 days in winter  
- FERNS (Boston Fern, Maidenhair): Every 2-4 days year-round
- DROUGHT-TOLERANT (Spider Plant, Dracaena): Every 10-14 days in summer, 14-21 days in winter

You MUST identify the plant's category and apply the correct watering schedule. Overwatering kills more houseplants than underwatering.`;

  const userPrompt = `Provide detailed care information for: **${plantSpecies}**

Return ONLY a valid JSON object with NO markdown formatting, NO backticks, NO additional text:

{
  "description": "Brief description of the plant including natural habitat (2-3 sentences)",
  "watering": "Detailed watering instructions. Specify frequency based on plant type (succulent/tropical/fern/drought-tolerant). Include signs of over/underwatering.",
  "sunlight": "Light requirements and ideal placement",
  "poisonousToHumans": "Toxicity information or 'Non-toxic to humans'",
  "poisonousToPets": "Pet toxicity or 'Non-toxic to pets'",
  "scientificName": "Scientific name",
  "family": "Plant family",
  "additionalCareTips": "Temperature, humidity, soil, fertilizing, common issues",
  "watering_schedule": {
    "spring_summer": "X-Y days or X-Y weeks (e.g., '14-21 days', '2-3 weeks')",
    "fall_winter": "X-Y days or X-Y weeks"
  },
  "whereToBuy": "Common retailers"
}

Examples of correct watering_schedule values:
- Snake Plant (succulent): {"spring_summer": "14-21 days", "fall_winter": "21-28 days"}
- Pothos (tropical): {"spring_summer": "5-7 days", "fall_winter": "7-10 days"}
- Boston Fern: {"spring_summer": "2-4 days", "fall_winter": "3-5 days"}`;

  let attempt = 0;
  let success = false;
  let output = '';

  while (attempt < MAX_RETRIES && !success) {
    try {
      attempt++;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'Qwen/Qwen2.5-72B-Instruct',
          messages: [
            { role: 'system', content: systemPrompt },  // ⬅️ ADD THIS
            { role: 'user', content: userPrompt }       // ⬅️ SEPARATE USER MESSAGE
          ],
          max_tokens: 1500,
          temperature: 0.1,  // Lower for accuracy
          top_p: 0.9,
          stream: false,
        }),
      });

      if (!response.ok) {
        console.error('Error fetching data:', response.status, response.statusText);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const json = await response.json();
      output = json.choices[0]?.message?.content;

      console.log('Raw LLM response:', output);

      // Clean up the response
      output = output.trim();
      if (output.startsWith('```json')) {
        output = output.slice(7);
      }
      if (output.startsWith('```')) {
        output = output.slice(3);
      }
      if (output.endsWith('```')) {
        output = output.slice(0, -3);
      }
      output = output.trim();

      const plantInfo: PlantInfo = JSON.parse(output);
      success = true;
      return plantInfo;
    } catch (error) {
      if (attempt >= MAX_RETRIES) {
        console.error(`Error parsing JSON response on attempt ${attempt}:`, error);
        console.error('Output was:', output);
        return null;
      }
    }
  }

  return null;
}