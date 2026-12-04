// Curated content shared with the web app (synced by scripts/sync-content.mjs).
import rawArticles from "./content/articles.json";
import rawCatalog from "./content/care_guides.json";

export type CareEntry = { title?: string; text: string; source_ids?: string[] };
export type CareSource = {
  id: string; title: string; publisher?: string; url?: string; published?: string;
  section?: string; scope?: string; type?: string;
};
export type CareGuide = {
  name?: string; intro?: string; summary?: string; short_description?: string;
  symptoms?: CareEntry[]; steps?: CareEntry[]; appearance?: CareEntry[]; differential?: string;
  seek_help?: string; caution?: string; checked_at?: string; sources: CareSource[];
};
type RawGuide = Omit<CareGuide, "sources" | "checked_at"> & { source_sections?: Record<string, string> };
type Catalog = {
  checked_at: string;
  sources: Record<string, Omit<CareSource, "id" | "section">>;
  guides: Record<string, RawGuide>;
  unconfirmed: RawGuide;
};
export type Article = {
  id: string; category: string; type: string; title: string; source: string; date?: string;
  summary: string; url: string; tags: string[];
};
export type Probability = { label?: string; name: string; probability: number };
export type Diagnosis = {
  label: string; disease_name: string; confidence: number; probabilities: Probability[];
  summary?: string; guidance?: string; speech_guidance?: string; uncertain?: boolean; model?: string;
  care_guide?: CareGuide;
};

export const catalog = rawCatalog as unknown as Catalog;
export const articles = rawArticles as Article[];

export function catalogGuide(raw?: RawGuide | null): CareGuide | null {
  if (!raw) return null;
  return {
    ...raw,
    checked_at: catalog.checked_at,
    sources: Object.entries(raw.source_sections || {}).map(([id, section]) => ({
      ...(catalog.sources[id] as CareSource), id, section,
    })),
  };
}

export const diseaseGuides = Object.values(catalog.guides).map((raw) => catalogGuide(raw)!) as CareGuide[];

/** Never show a disease-specific treatment path for low-confidence results (same rule as web). */
export function careGuideFor(result: Diagnosis): CareGuide | null {
  if (result.uncertain || !catalog.guides[result.label]) return catalogGuide(catalog.unconfirmed);
  return result.care_guide || catalogGuide(catalog.guides[result.label]);
}

/** Confident "healthy" only: a low-confidence healthy guess must not look reassuring. */
export function isHealthy(result: Diagnosis) {
  return !result.uncertain && (result.label === "Leaf_Healthy" || result.disease_name === "Lá khỏe");
}

export function diagnosisTitle(result: Diagnosis) {
  if (result.uncertain) return `Chưa chắc chắn: ${result.disease_name}`;
  return isHealthy(result) ? "Lá khỏe" : `Nghi mắc ${result.disease_name}`;
}

export function speechTextFor(result: Diagnosis) {
  const care = careGuideFor(result);
  const summary = result.uncertain ? "Kết quả nhận diện chưa chắc chắn." : result.summary || diagnosisTitle(result);
  const guidance = care ? `${care.summary || ""} ${care.caution || ""}` : result.guidance || "";
  return `${summary} Độ tin cậy ${Math.round(result.confidence * 100)} phần trăm. ${guidance}`.trim();
}

export function normalize(text: string) {
  return text.toLocaleLowerCase("vi");
}

/** Gemini answers are Markdown; show and read them as plain text. */
export function plainAnswer(text: string) {
  return text.replace(/^#{1,6}\s*/gm, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*[*-]\s+/gm, "• ").replace(/`([^`]+)`/g, "$1");
}
