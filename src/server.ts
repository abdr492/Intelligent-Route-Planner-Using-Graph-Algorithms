import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import {join} from 'node:path';

import { GoogleGenAI, Type } from '@google/genai';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
app.use(express.json());

// Lazy initialize Gemini client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env['GEMINI_API_KEY'];
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY' && apiKey !== '') {
      aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
  }
  return aiClient;
}

interface FallbackPlace {
  found: boolean;
  name: string;
  latitude: number;
  longitude: number;
  population: number;
  connections: { to: string; distanceKm: number; timeMin: number; costInr: number; type: string }[];
  description: string;
}

// Fallback pre-calculated places for resilience
const FALLBACK_PLACES: Record<string, FallbackPlace> = {
  varanasi: {
    found: true,
    name: 'Varanasi',
    latitude: 25.3176,
    longitude: 82.9739,
    population: 1200000,
    connections: [
      { to: 'Lucknow', distanceKm: 320, timeMin: 280, costInr: 350, type: 'highway' },
      { to: 'Kolkata', distanceKm: 680, timeMin: 620, costInr: 800, type: 'highway' }
    ],
    description: 'Resolved using local fallback. Varanasi is a major cultural and historical city on the Ganges, connected to Lucknow and Kolkata.'
  },
  amritsar: {
    found: true,
    name: 'Amritsar',
    latitude: 31.6340,
    longitude: 74.8723,
    population: 1130000,
    connections: [
      { to: 'Chandigarh', distanceKm: 230, timeMin: 240, costInr: 250, type: 'highway' },
      { to: 'Delhi', distanceKm: 450, timeMin: 420, costInr: 500, type: 'highway' }
    ],
    description: 'Resolved using local fallback. Home to the Golden Temple, Amritsar is linked to the national network via Chandigarh.'
  },
  srinagar: {
    found: true,
    name: 'Srinagar',
    latitude: 34.0837,
    longitude: 74.7973,
    population: 1200000,
    connections: [
      { to: 'Chandigarh', distanceKm: 560, timeMin: 680, costInr: 600, type: 'highway' },
      { to: 'Delhi', distanceKm: 810, timeMin: 960, costInr: 900, type: 'highway' }
    ],
    description: 'Resolved using local fallback. High-altitude city Srinagar connects through national transport channels in Chandigarh.'
  },
  kanyakumari: {
    found: true,
    name: 'Kanyakumari',
    latitude: 8.0883,
    longitude: 77.5385,
    population: 250000,
    connections: [
      { to: 'Bangalore', distanceKm: 660, timeMin: 600, costInr: 750, type: 'highway' },
      { to: 'Chennai', distanceKm: 700, timeMin: 660, costInr: 800, type: 'highway' }
    ],
    description: 'Resolved using local fallback. The southern tip of mainland India, connecting major transit runs to Bangalore and Chennai.'
  },
  tajmahal: {
    found: true,
    name: 'Taj Mahal (Agra)',
    latitude: 27.1751,
    longitude: 78.0421,
    population: 10000,
    connections: [
      { to: 'Agra', distanceKm: 5, timeMin: 15, costInr: 0, type: 'expressway' },
      { to: 'Delhi', distanceKm: 220, timeMin: 180, costInr: 410, type: 'expressway' }
    ],
    description: 'Resolved using local fallback. Set close to Agra network nodes, allowing direct routing onto Agra and Delhi grids.'
  }
};

/**
 * Intelligent geocoding endpoint utilizing Gemini flash to extract coordinates and compute
 * highway segments linking any dynamic landmark or city in India to the standard road grid.
 */
app.post('/api/geocode', async (req, res) => {
  const { place } = req.body;
  if (!place || typeof place !== 'string' || place.trim() === '') {
    res.status(400).json({ error: 'Please submit a valid place name.' });
    return;
  }

  const query = place.trim().toLowerCase();
  
  // Try fallback list first for extreme speed or key absence
  const cleanedQuery = query.replace(/[^a-z0-9]/g, '');
  if (FALLBACK_PLACES[cleanedQuery]) {
    res.json(FALLBACK_PLACES[cleanedQuery]);
    return;
  }

  const client = getGeminiClient();
  if (!client) {
    // Determine deterministic coordinates near Central India based on name characters
    const hash = query.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const pseudoLat = 20.0 + (hash % 100) / 10.0; // 20.0 - 30.0
    const pseudoLng = 74.0 + (hash % 150) / 10.0; // 74.0 - 89.0
    const pseudoName = place.charAt(0).toUpperCase() + place.slice(1);
    
    res.json({
      found: true,
      name: pseudoName,
      latitude: pseudoLat,
      longitude: pseudoLng,
      population: 50000 + (hash * 100) % 500000,
      connections: [
        { to: 'Bhopal', distanceKm: 250, timeMin: 220, costInr: 250, type: 'highway' },
        { to: 'Indore', distanceKm: 280, timeMin: 250, costInr: 280, type: 'highway' }
      ],
      description: `Dynamically compiled using deterministic simulation (Gemini API key not configured yet). Placed near Central India.`
    });
    return;
  }

  try {
    const prompt = `Geolocate this specific place/city in India: "${place}".
Restrict output to valid Coordinates in India (Lat 8 to 38, Lng 68 to 97).
Determine travel segments from this place to EXACTLY 2 or 3 of these standard network cities:
"Delhi", "Jaipur", "Agra", "Lucknow", "Ahmedabad", "Indore", "Bhopal", "Kolkata", "Surat", "Nagpur", "Mumbai", "Pune", "Hyderabad", "Goa", "Bangalore", "Chennai", "Chandigarh".
Provide driving distances (km), travel times (min), toll expenses (INR), and road types ('highway' or 'expressway') connecting this custom location cleanly to those closest cities.
Describe briefly how it hooks into the transport system.`;

    const response = await client.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            found: { type: Type.BOOLEAN, description: "True if the place fits within or near India's borders." },
            name: { type: Type.STRING, description: "Standard official name of the landmark or city." },
            latitude: { type: Type.NUMBER, description: "Latitude coordinates in India." },
            longitude: { type: Type.NUMBER, description: "Longitude coordinates in India." },
            population: { type: Type.INTEGER, description: "Approximate population headcount." },
            connections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  to: { type: Type.STRING, description: "Exact name of a standard grid city from the provided list." },
                  distanceKm: { type: Type.NUMBER, description: "Distance by road in kilometers." },
                  timeMin: { type: Type.NUMBER, description: "Average travel time in minutes." },
                  costInr: { type: Type.NUMBER, description: "Toll/tax/fuel costs in Indian National Rupees (INR)." },
                  type: { type: Type.STRING, description: "'highway' or 'expressway'" }
                },
                required: ["to", "distanceKm", "timeMin", "costInr", "type"]
              }
            },
            description: { type: Type.STRING, description: "Informative high-level summary of connectivity." }
          },
          required: ["found", "name", "latitude", "longitude", "population", "connections", "description"]
        }
      }
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (error: unknown) {
    console.error('Gemini error:', error);
    const errMessage = error instanceof Error ? error.message : String(error);
    res.status(500).json({ error: 'Failed to interpret place with AI. Fallback triggered.', details: errMessage });
  }
});

const angularApp = new AngularNodeAppEngine();

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
