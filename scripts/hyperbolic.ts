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

  const prompt = `You are an expert botanist and horticulturist with extensive knowledge of plant care requirements. Provide accurate, practical care information for: **${plantSpecies}**.

CRITICAL: Pay special attention to the plant's natural habitat and water needs:
- Succulents/Cacti: Water sparingly (every 2-4 weeks or longer)
- Tropical plants: Keep soil consistently moist
- Desert plants: Allow soil to dry completely between waterings
- Temperate plants: Water when top inch of soil is dry

Return ONLY a JSON object (no markdown, no backticks) with these exact keys:

{
  "description": "Brief overview including appearance and unique characteristics (2-3 sentences)",
  "watering": "Detailed watering guidance including frequency, signs of overwatering/underwatering, and seasonal adjustments. Be specific about how often to water based on the plant type.",
  "sunlight": "Specific light requirements (direct sun, bright indirect, low light, etc.) and ideal placement",
  "poisonousToHumans": "Toxicity level and specific symptoms if ingested. If non-toxic, state 'Non-toxic to humans'",
  "poisonousToPets": "Toxicity to cats/dogs with specific symptoms. If non-toxic, state 'Non-toxic to pets'",
  "scientificName": "Full scientific name with authority",
  "family": "Plant family name",
  "additionalCareTips": "Key care tips including: ideal temperature range, humidity preferences, soil type, fertilizing schedule, common pests/diseases, and propagation methods",
  "watering_schedule": {
    "spring_summer": "X-Y days" or "X-Y weeks" for growing season (use higher frequency),
    "fall_winter": "X-Y days" or "X-Y weeks" for dormant season (use lower frequency)
  },
  "whereToBuy": "Common retailers that carry this plant (e.g., local nurseries, Home Depot, Lowe's, specialized online retailers)"
}

Format for watering_schedule:
- Days: "7-10 days", "14-21 days"
- Weeks: "2-3 weeks", "3-4 weeks"
- Use ONLY the number and unit, nothing else

Examples of correct watering schedules by plant type:
- Cactus/Succulent: "21-28 days" (spring_summer), "28-42 days" (fall_winter)
- Tropical: "5-7 days" (spring_summer), "7-10 days" (fall_winter)
- Fern: "3-5 days" (spring_summer), "5-7 days" (fall_winter)

Return ONLY the JSON object with no additional text.`;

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
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 1024,
          temperature: 0.3, 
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

      // Log the raw response for debugging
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

      // Try parsing the cleaned output as JSON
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