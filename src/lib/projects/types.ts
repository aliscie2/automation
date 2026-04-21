export type TaskResult = {
  type: "success" | "error" | "info" | "debug" | "summary";
  title: string;
  body: string;
};

export interface ProjectCommand {
  name: string;
  hint?: string;
  desc: string;
  aliases?: string[];
  run: (args: string, project: Project) => Promise<TaskResult>;
}

export type StatusRow = {
  label: string;
  value: string;
  tone?: "ok" | "warn" | "muted";
};

export interface Project {
  id: string;
  label: string;
  color: string;
  cwd: string;
  context: string;
  commands: ProjectCommand[];
  status?: () => Promise<StatusRow[]>;
}
