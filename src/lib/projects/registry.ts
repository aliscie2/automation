import type { Project } from "./types";
import { preredact } from "./preredact";
import { automation } from "./automation";
import { groqtalk } from "./groqtalk";
import { eyerest } from "./eyerest";
import { claudeProject } from "./claude";

export const PROJECTS: Project[] = [preredact, automation, groqtalk, eyerest, claudeProject];

const STORAGE_KEY = "automation.activeProject";

export function getActiveProjectId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && PROJECTS.some((p) => p.id === saved)) return saved;
  } catch {}
  return PROJECTS[0].id;
}

export function setActiveProjectId(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {}
}

export function getProject(id: string): Project {
  return PROJECTS.find((p) => p.id === id) ?? PROJECTS[0];
}
