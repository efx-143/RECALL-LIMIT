import { useEffect, useState } from "react";

export interface AssetManifest {
  models: Record<string, string | null>;
  generatedImages: Record<string, string>;
  videoLoops: Record<string, string | null>;
}

const DEFAULT_IMAGES: Record<string, string> = {
  portrait_detective: "/assets/generated/portrait_detective.webp",
  portrait_salesman: "/assets/generated/portrait_salesman.webp",
  portrait_insider: "/assets/generated/portrait_insider.webp",
  card_calling_card: "/assets/generated/card_calling_card.webp",
  card_scene_a_shop: "/assets/generated/card_scene_a_shop.webp",
  card_scene_b_alley: "/assets/generated/card_scene_b_alley.webp",
  card_scene_c_study: "/assets/generated/card_scene_c_study.webp",
  backdrop_void: "/assets/generated/backdrop_void.webp",
  tex_slate_grid: "/assets/generated/tex_slate_grid.webp",
};

let cachedManifest: AssetManifest | null = null;
let manifestPromise: Promise<AssetManifest> | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

export async function loadAssetManifest(): Promise<AssetManifest> {
  if (cachedManifest) return cachedManifest;
  if (manifestPromise) return manifestPromise;
  manifestPromise = fetch("/assets/models/manifest.json")
    .then(async (res) => {
      if (!res.ok) throw new Error("manifest missing");
      const data = (await res.json()) as AssetManifest;
      cachedManifest = {
        models: data.models ?? {},
        generatedImages: { ...DEFAULT_IMAGES, ...(data.generatedImages ?? {}) },
        videoLoops: data.videoLoops ?? {},
      };
      notifyListeners();
      return cachedManifest;
    })
    .catch(() => {
      cachedManifest = {
        models: {},
        generatedImages: DEFAULT_IMAGES,
        videoLoops: {},
      };
      notifyListeners();
      return cachedManifest;
    });
  return manifestPromise;
}

export function getGeneratedImage(key: keyof typeof DEFAULT_IMAGES | string): string {
  return cachedManifest?.generatedImages[key] ?? DEFAULT_IMAGES[key] ?? "";
}

export function getModelPath(key: string): string | null {
  return cachedManifest?.models[key] ?? null;
}

export function useModelPath(key: string): string | null {
  const [url, setUrl] = useState<string | null>(() => getModelPath(key));
  useEffect(() => {
    setUrl(getModelPath(key));
    const onUpdate = () => setUrl(getModelPath(key));
    listeners.add(onUpdate);
    if (!cachedManifest) {
      void loadAssetManifest();
    }
    return () => {
      listeners.delete(onUpdate);
    };
  }, [key]);
  return url;
}

