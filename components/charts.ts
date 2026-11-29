/**
 * Everything that draws with recharts, loaded through this one module (always via a dynamic
 * import), so the app has a single ~360 KB copy of the chart library. Imported separately, the
 * bundler gave each screen its own copy, and each one was downloaded again.
 */
export { SolvesOverTime } from "./analytics/SolvesOverTime";
export { SolveDistribution } from "./analytics/SolveDistribution";
export { PbStaircase } from "./analytics/PbStaircase";
export { CompetitorBenchmark } from "./analytics/CompetitorBenchmark";
export { DrillProgress } from "./trainer/drills/DrillProgress";
export { HistoryView } from "./smartcube/HistoryView";
export { InsightsView } from "./smartcube/InsightsView";
