import { ChangeDetectionStrategy, Component, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { 
  GraphNode, 
  GraphEdge, 
  RouteResult, 
  DEFAULT_NODES, 
  DEFAULT_EDGES, 
  runDijkstra, 
  runAStar, 
  runBFS, 
  runBellmanFord
} from './utils/graph-algorithms';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [CommonModule, ReactiveFormsModule, MatIconModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  // Expose JavaScript globals for use in template expressions
  protected readonly Math = Math;

  // Detailed, continuous coordinates tracing out the map outline of India geographically
  indiaOutlinePath = computed(() => {
    const rawPoints = [
      // === Northern Front (Jammu, Kashmir & Ladakh) ===
      { lng: 74.0, lat: 34.5 },
      { lng: 74.5, lat: 35.1 },
      { lng: 74.8, lat: 35.4 },
      { lng: 74.7, lat: 35.8 },
      { lng: 75.3, lat: 35.9 },
      { lng: 76.2, lat: 35.9 },
      { lng: 76.8, lat: 35.5 },
      { lng: 77.2, lat: 35.4 },
      { lng: 77.5, lat: 35.7 },
      { lng: 78.3, lat: 35.3 },
      { lng: 78.8, lat: 35.1 }, // Karakoram Zone
      { lng: 79.2, lat: 34.4 }, // Aksai Chin boundary
      { lng: 79.1, lat: 33.7 },
      { lng: 78.5, lat: 32.7 },
      
      // === Himachal & Uttarakhand (Bordering Tibet) ===
      { lng: 78.9, lat: 31.8 },
      { lng: 80.1, lat: 31.0 },
      { lng: 81.0, lat: 30.2 }, // Lipulekh Pass Area
      
      // === Nepal Boundary (Outline runs south of Nepal ridge) ===
      { lng: 81.3, lat: 29.5 },
      { lng: 82.5, lat: 28.5 },
      { lng: 84.1, lat: 27.5 },
      { lng: 85.3, lat: 26.8 },
      { lng: 87.0, lat: 26.5 },
      { lng: 88.0, lat: 26.4 }, // Sikkim West boundary
      
      // === Sikkim Node ===
      { lng: 88.1, lat: 27.3 },
      { lng: 88.6, lat: 28.1 }, // Sikkim North tip
      { lng: 88.9, lat: 27.3 }, // Sikkim East boundary
      
      // === Bhutan Boundary ===
      { lng: 89.0, lat: 26.9 },
      { lng: 91.5, lat: 26.9 },
      
      // === Arunachal Pradesh (Northeastern Arc - "Complete Map") ===
      { lng: 91.6, lat: 27.5 },
      { lng: 92.0, lat: 27.8 },
      { lng: 93.5, lat: 28.5 },
      { lng: 94.5, lat: 28.8 },
      { lng: 96.0, lat: 29.3 }, // North tip of Eastern bend
      { lng: 97.2, lat: 28.5 }, // Easternmost point (Anjaw)
      { lng: 97.4, lat: 28.1 },
      
      // === Nagaland & Manipur Border (Along Myanmar) ===
      { lng: 96.3, lat: 26.5 },
      { lng: 95.3, lat: 25.8 },
      { lng: 94.3, lat: 24.8 },
      { lng: 94.0, lat: 23.5 },
      
      // === Mizoram (Southeast extreme) ===
      { lng: 93.3, lat: 22.4 },
      { lng: 92.9, lat: 22.0 }, // Southern point of Mizoram
      { lng: 92.4, lat: 22.8 },
      
      // === Tripura ===
      { lng: 92.2, lat: 23.8 },
      { lng: 92.2, lat: 24.4 },
      { lng: 91.2, lat: 24.0 }, 
      { lng: 91.2, lat: 23.0 }, // Southern tip of Tripura
      { lng: 91.6, lat: 22.7 },
      
      // === Bangladesh Boundaries ===
      { lng: 92.0, lat: 25.1 }, // Meghalaya Border
      { lng: 90.0, lat: 25.2 },
      { lng: 89.8, lat: 25.8 },
      { lng: 89.0, lat: 25.4 },
      { lng: 88.9, lat: 24.0 },
      { lng: 89.1, lat: 22.5 }, // Ganges-Brahmaputra Delta
      
      // === West Bengal Coastline ===
      { lng: 88.3, lat: 21.6 },
      { lng: 87.5, lat: 21.5 },
      
      // === Odisha Coast ===
      { lng: 87.0, lat: 21.2 },
      { lng: 86.6, lat: 20.3 }, // Mahanadi delta
      { lng: 85.3, lat: 19.5 }, // Chilika Lake region
      { lng: 84.0, lat: 18.2 },
      
      // === Andhra Pradesh Coast ===
      { lng: 82.5, lat: 16.8 }, // Godavari Basin
      { lng: 81.2, lat: 15.8 }, // Krishna Basin
      { lng: 80.2, lat: 14.3 },
      { lng: 80.2, lat: 13.5 }, // Pulicat
      
      // === Tamil Nadu Coast & Kanyakumari Cape ===
      { lng: 80.3, lat: 13.0 }, // Chennai
      { lng: 79.9, lat: 11.5 },
      { lng: 79.8, lat: 10.3 }, // Point Calimere
      { lng: 79.1, lat: 9.3 },  // Pamban Island
      { lng: 78.1, lat: 8.5 },
      { lng: 77.5, lat: 8.08 }, // Kanyakumari (Southern Cape)
      
      // === Malabar Coast (Kerala / Karnataka / Goa) ===
      { lng: 76.9, lat: 8.5 },  // Thiruvananthapuram
      { lng: 76.2, lat: 10.0 }, // Kochi
      { lng: 75.6, lat: 11.7 }, // Kozhikode
      { lng: 74.8, lat: 12.8 }, // Mangaluru
      { lng: 74.0, lat: 14.5 },
      { lng: 73.7, lat: 15.6 }, // Goa
      
      // === Konkan Coast (Maharashtra) ===
      { lng: 73.2, lat: 16.8 },
      { lng: 72.8, lat: 19.0 }, // Mumbai
      { lng: 72.7, lat: 20.2 },
      
      // === Gujarat Peninsula (Saurashtra & Rann of Kutch) ===
      { lng: 72.9, lat: 21.0 }, // Gulf of Khambhat
      { lng: 72.1, lat: 22.0 },
      { lng: 71.8, lat: 21.0 }, // Diu
      { lng: 70.8, lat: 20.7 },
      { lng: 69.5, lat: 22.2 }, // Dwarka tip
      { lng: 70.0, lat: 22.8 }, // Gulf of Kutch
      { lng: 68.9, lat: 23.0 },
      { lng: 68.2, lat: 23.6 }, // Sir Creek (Western endpoint)
      
      // === Thar Desert & Pakistan Boundary ===
      { lng: 68.8, lat: 24.3 },
      { lng: 70.1, lat: 24.8 },
      { lng: 70.5, lat: 25.5 },
      { lng: 70.3, lat: 26.8 },
      { lng: 71.5, lat: 27.8 },
      { lng: 72.8, lat: 28.8 },
      { lng: 73.8, lat: 29.9 },
      
      // === Punjab & Jammu Boundary ===
      { lng: 74.4, lat: 31.0 },
      { lng: 74.5, lat: 32.2 },
      { lng: 73.8, lat: 32.8 },
      { lng: 73.5, lat: 33.7 }
    ];

    return rawPoints
      .map((p, i) => {
        const x = this.getXPercent(p.lng) * 4;
        const y = this.getYPercent(p.lat) * 3;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ') + ' Z';
  });

  // Resolve node geometries with strict type checks for templates
  findNodeByName(name: string): GraphNode | undefined {
    return this.allNodes().find(n => n.name === name);
  }

  // Navigation sidebar tab state
  activeTab = signal<'overview' | 'route-finder' | 'battle' | 'map' | 'analytics'>('route-finder');

  // Interface Visual Customizer States (User requested customizable Dark/Light mode and color schemes)
  themeMode = signal<'dark' | 'light'>('dark');
  themeColor = signal<'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan'>('indigo');


  // Master Graph States (using Signals)
  allNodes = signal<GraphNode[]>(DEFAULT_NODES);
  allEdges = signal<GraphEdge[]>(DEFAULT_EDGES);

  // Search Engine states
  searchQuery = signal<string>('');
  searchLoading = signal<boolean>(false);
  searchError = signal<string | null>(null);
  searchSuccessMsg = signal<string | null>(null);

  // Active Routing Panel values
  sourceCity = signal<string>('Mumbai');
  destinationCity = signal<string>('Delhi');
  optimizeBy = signal<'distanceKm' | 'timeMin' | 'costInr' | 'rating'>('distanceKm');
  selectedAlgorithm = signal<'dijkstra' | 'astar' | 'bfs' | 'bellman-ford'>('dijkstra');

  // Path computation results
  routeResult = signal<RouteResult | null>(null);

  // Algorithm Benchmark details
  battleResults = signal<Record<string, RouteResult | null>>({
    dijkstra: null,
    astar: null,
    bfs: null,
    'bellman-ford': null
  });

  // Tooltip & Interactive map hover details
  hoveredNode = signal<GraphNode | null>(null);
  selectedNodeDetails = signal<GraphNode | null>(DEFAULT_NODES.find(n => n.name === 'Delhi') || null);

  // Auto-calculated node lists
  citiesList = computed(() => this.allNodes().map(n => n.name).sort());
  customCitiesCount = computed(() => this.allNodes().filter(n => n.isCustom).length);

  // Analytics computed parameters
  avgEdgeDistance = computed(() => {
    const edges = this.allEdges();
    if (edges.length === 0) return 0;
    return Math.round(edges.reduce((sum, e) => sum + e.distanceKm, 0) / edges.length);
  });

  expresswayCount = computed(() => this.allEdges().filter(e => e.type === 'expressway').length);
  expresswayPercentage = computed(() => {
    const edges = this.allEdges();
    if (edges.length === 0) return 0;
    return Math.round((this.expresswayCount() / edges.length) * 100);
  });

  averageRoadRating = computed(() => {
    const edges = this.allEdges();
    if (edges.length === 0) return 0;
    const sum = edges.reduce((acc, e) => acc + e.rating, 0);
    return Number((sum / edges.length).toFixed(2));
  });

  maxConnectionsCity = computed(() => {
    const counts: Record<string, number> = {};
    for (const node of this.allNodes()) {
      counts[node.name] = 0;
    }
    for (const edge of this.allEdges()) {
      if (counts[edge.from] !== undefined) counts[edge.from]++;
      if (counts[edge.to] !== undefined) counts[edge.to]++;
    }
    let maxCity = 'Nagpur';
    let maxVal = 0;
    for (const city in counts) {
      if (counts[city] > maxVal) {
        maxVal = counts[city];
        maxCity = city;
      }
    }
    return { name: maxCity, connections: maxVal };
  });

  // Reactive effects to recalculate routes automatically if selections change
  constructor() {
    effect(() => {
      // Auto recalculate main chosen route
      this.calculateCurrentRoute();
    });

    effect(() => {
      // Auto recalculate battle benchmark statistics
      this.calculateBattleRoutes();
    });

    effect(() => {
      // Synchronize light/dark mode and color accent overrides onto document.body and documentElement
      const mode = this.themeMode();
      const accent = this.themeColor();
      if (typeof document !== 'undefined') {
        document.body.setAttribute('data-theme', mode);
        document.body.setAttribute('data-accent', accent);
        document.documentElement.setAttribute('data-theme', mode);
        document.documentElement.setAttribute('data-accent', accent);
      }
    });
  }

  // Trigger main route calculation
  calculateCurrentRoute() {
    const nodes = this.allNodes();
    const edges = this.allEdges();
    const start = this.sourceCity();
    const end = this.destinationCity();
    const mode = this.optimizeBy();
    const algo = this.selectedAlgorithm();

    if (start === end) {
      this.routeResult.set(null);
      return;
    }

    let result: RouteResult;

    switch (algo) {
      case 'astar':
        result = runAStar(nodes, edges, start, end, mode);
        break;
      case 'bfs':
        result = runBFS(nodes, edges, start, end);
        break;
      case 'bellman-ford':
        result = runBellmanFord(nodes, edges, start, end, mode);
        break;
      case 'dijkstra':
      default:
        result = runDijkstra(nodes, edges, start, end, mode);
        break;
    }

    this.routeResult.set(result);
  }

  // Calculate paths for all 4 algorithms side by side
  calculateBattleRoutes() {
    const nodes = this.allNodes();
    const edges = this.allEdges();
    const start = this.sourceCity();
    const end = this.destinationCity();
    const mode = this.optimizeBy();

    if (start === end) {
      this.battleResults.set({
        dijkstra: null,
        astar: null,
        bfs: null,
        'bellman-ford': null
      });
      return;
    }

    const dijkstraResult = runDijkstra(nodes, edges, start, end, mode);
    const astarResult = runAStar(nodes, edges, start, end, mode);
    const bfsResult = runBFS(nodes, edges, start, end);
    const bfResult = runBellmanFord(nodes, edges, start, end, mode);

    this.battleResults.set({
      dijkstra: dijkstraResult,
      astar: astarResult,
      bfs: bfsResult,
      'bellman-ford': bfResult
    });
  }

  // Maps geographical longitude to visual percentage coordinates
  getXPercent(lng: number): number {
    // 200 is center of SVG 400 width. 8.58 px/deg renders complete India map layout proportionally in top-down projection.
    const x_px = 200 + 8.58 * (lng - 78.5);
    return x_px / 4;
  }

  // Maps geographical latitude to visual percentage coordinates
  getYPercent(lat: number): number {
    // 150 is center of SVG 300 height. 9.27 px/deg matches the X scale factor adjusted for Mercator/Equirectangular 22 degrees N.
    const y_px = 150 - 9.27 * (lat - 21.75);
    return y_px / 3;
  }

  // Set visual map selections directly
  onNodeClick(node: GraphNode) {
    this.selectedNodeDetails.set(node);
  }

  setAsSource(name: string) {
    if (this.destinationCity() === name) {
      // Toggle positions securely
      this.destinationCity.set(this.sourceCity());
    }
    this.sourceCity.set(name);
  }

  setAsDestination(name: string) {
    if (this.sourceCity() === name) {
      // Toggle positions securely
      this.sourceCity.set(this.destinationCity());
    }
    this.destinationCity.set(name);
  }

  // Shortcut triggers
  triggerQuickRoute(from: string, to: string) {
    this.sourceCity.set(from);
    this.destinationCity.set(to);
    this.activeTab.set('route-finder');
  }

  // Form selections updater
  onSelectOption(type: 'source' | 'dest' | 'opt' | 'algo', val: string) {
    if (type === 'source') {
      this.setAsSource(val);
    } else if (type === 'dest') {
      this.setAsDestination(val);
    } else if (type === 'opt') {
      this.optimizeBy.set(val as 'distanceKm' | 'timeMin' | 'costInr' | 'rating');
    } else if (type === 'algo') {
      this.selectedAlgorithm.set(val as 'dijkstra' | 'astar' | 'bfs' | 'bellman-ford');
    }
  }

  // Dynamic geolocation call wrapping Express Route
  async searchCustomLocation(placeName: string) {
    if (!placeName || placeName.trim() === '') return;
    
    this.searchLoading.set(true);
    this.searchError.set(null);
    this.searchSuccessMsg.set(null);

    try {
      const response = await fetch('/api/geocode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ place: placeName })
      });

      if (!response.ok) {
        throw new Error('Server returned error status ' + response.status);
      }

      const result = await response.json();

      if (!result.found) {
        this.searchError.set(`Location "${result.name || placeName}" could not be geolocated within India's borders on Google Maps.`);
        this.searchLoading.set(false);
        return;
      }

      // Format custom node
      const formattedNode: GraphNode = {
        name: result.name,
        lat: result.latitude,
        lng: result.longitude,
        population: result.population || 500000,
        connections: result.connections ? result.connections.length : 2,
        isCustom: true,
        description: result.description || 'Custom location verified using intelligent geocoding.'
      };

      // Check if node is already present in dataset, update or append
      const existingNodes = this.allNodes();
      const nodeIndex = existingNodes.findIndex(n => n.name.toLowerCase() === formattedNode.name.toLowerCase());
      
      const updatedNodes = [...existingNodes];
      if (nodeIndex >= 0) {
        updatedNodes[nodeIndex] = formattedNode;
      } else {
        updatedNodes.push(formattedNode);
      }

      // Parse and attach connections to standard dataset
      const updatedEdges = [...this.allEdges()];
      if (result.connections && Array.isArray(result.connections)) {
        for (const conn of result.connections) {
          // Double check that connecting node exists, otherwise reference Delhi or Mumbai
          const targetExists = existingNodes.some(n => n.name.toLowerCase() === conn.to.toLowerCase());
          const targetName = targetExists ? conn.to : 'Delhi';

          // Avoid duplicate edges
          const edgeExists = updatedEdges.some(e => 
            (e.from.toLowerCase() === formattedNode.name.toLowerCase() && e.to.toLowerCase() === targetName.toLowerCase()) ||
            (e.from.toLowerCase() === targetName.toLowerCase() && e.to.toLowerCase() === formattedNode.name.toLowerCase())
          );

          if (!edgeExists) {
            updatedEdges.push({
              from: formattedNode.name,
              to: targetName,
              distanceKm: conn.distanceKm || 200,
              timeMin: conn.timeMin || 180,
              costInr: conn.costInr || 220,
              type: conn.type || 'highway',
              rating: 4.2
            });
          }
        }
      }

      // Synchronize state
      this.allNodes.set(updatedNodes);
      this.allEdges.set(updatedEdges);
      
      this.selectedNodeDetails.set(formattedNode);
      this.sourceCity.set(formattedNode.name); // Automatically set source to custom geocoded city
      
      this.searchSuccessMsg.set(`Successfully added "${formattedNode.name}" and linked it to the Indian Road Network! Set as modern itinerary source.`);
      this.searchQuery.set(''); // Clear bar
    } catch (e: unknown) {
      console.error(e);
      const errMessage = e instanceof Error ? e.message : String(e);
      this.searchError.set('Error communicating with Indian geolocation server: ' + errMessage);
    } finally {
      this.searchLoading.set(false);
    }
  }

  // Utility checking if an edge is part of our calculated path
  isEdgeInActivePath(from: string, to: string): boolean {
    const route = this.routeResult();
    if (!route || !route.path || route.path.length < 2) return false;
    
    const path = route.path;
    for (let i = 0; i < path.length - 1; i++) {
      if (
        (path[i] === from && path[i + 1] === to) ||
        (path[i] === to && path[i + 1] === from)
      ) {
        return true;
      }
    }
    return false;
  }
}
