import { statfs } from "node:fs/promises";
import os from "node:os";

// The whole server's free disk, free memory and load, read from inside the app's container: its disk is the server's
// disk, and Linux reports the server's own memory and load there. For admin pages only.
export type ServerSpace = { diskFree: number; diskTotal: number; memoryFree: number; memoryTotal: number; load: number; threads: number };

export async function serverSpace(): Promise<ServerSpace | null> {
  try {
    const d = await statfs("/");
    return {
      diskFree: d.bavail * d.bsize, diskTotal: d.blocks * d.bsize,
      memoryFree: os.freemem(), memoryTotal: os.totalmem(),
      load: os.loadavg()[2], threads: os.cpus().length,
    };
  } catch {
    return null;
  }
}

export const gb = (bytes: number) => {
  const n = bytes / 1e9;
  return `${n.toLocaleString("en-US", { maximumFractionDigits: n < 100 ? 1 : 0 })} GB`;
};

// Label, value and what it's out of, for the admin overview.
export const spaceStats = (s: ServerSpace): [string, string, string][] => [
  ["Free disk", gb(s.diskFree), `of ${gb(s.diskTotal)}`],
  ["Free memory", gb(s.memoryFree), `of ${gb(s.memoryTotal)}`],
  ["Load, 15 minutes", s.load.toFixed(1), `of ${s.threads} threads`],
];
