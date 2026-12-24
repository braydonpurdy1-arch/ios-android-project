import type { TaskRecord } from "../types.ts";
import { createId } from "../ids.ts";
import type { RecordStore } from "../memory/store.ts";

export class TaskManager {
  constructor(private readonly store: RecordStore) {}

  async create(objective: string, definitionOfDone: string[]): Promise<TaskRecord> {
    const task: TaskRecord = {
      id: createId("task"),
      objective,
      definitionOfDone,
      completedWork: [],
      remainingWork: [...definitionOfDone],
      blockers: [],
      evidenceIds: [],
      nextAction: definitionOfDone[0] ?? "Review objective",
      approvalState: "not_required",
      verificationState: "unverified",
      status: "open",
    };
    await this.store.put("tasks", task);
    return task;
  }

  async update(id: string, patch: Partial<TaskRecord>): Promise<TaskRecord> {
    const current = await this.store.get<TaskRecord>("tasks", id);
    if (!current) throw new Error("Task not found.");
    const next = { ...current, ...patch, id };
    if (next.remainingWork.length === 0 && next.verificationState === "verified" && next.blockers.length === 0) {
      next.status = "complete";
    } else if (next.status === "complete") {
      next.status = "open";
    }
    await this.store.put("tasks", next);
    return next;
  }

  async list(): Promise<TaskRecord[]> {
    return this.store.list<TaskRecord>("tasks");
  }
}
