// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadJobs, searchJobs, findJob } from "./lib/jobs.js";

const PORT = Number(process.env.PORT ?? 3000);
const DEFAULT_SAVED_PATH = new URL("./saved-jobs.json", import.meta.url);

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 10_000) {
      const error = new Error("Request body is too large");
      error.status = 413;
      throw error;
    }
  }
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error("Request body must be valid JSON");
    error.status = 400;
    throw error;
  }
}

async function loadSavedIds(path) {
  try {
    const data = JSON.parse(await readFile(path, "utf8"));
    if (!Array.isArray(data) || !data.every((id) => typeof id === "string")) {
      throw new Error("Saved jobs file must contain an array of job IDs");
    }
    return [...new Set(data)];
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

async function persistSavedIds(path, ids) {
  const filePath = path instanceof URL
    ? fileURLToPath(path)
    : path;

  await mkdir(dirname(filePath), { recursive: true });

  await writeFile(
    filePath,
    `${JSON.stringify(ids, null, 2)}\n`,
    "utf8"
  );
}
export function createApp({ savedJobsPath = DEFAULT_SAVED_PATH, jobsPath } = {}) {
  const getJobs = () => loadJobs(jobsPath);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await getJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }

      if (req.method === "GET" && url.pathname === "/api/saved") {
        const [jobs, ids] = await Promise.all([getJobs(), loadSavedIds(savedJobsPath)]);
        return sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
      }

      if (req.method === "POST" && url.pathname === "/api/saved") {
        const body = await readJsonBody(req);
        if (!body || typeof body.jobId !== "string" || !body.jobId.trim()) {
          return sendJson(res, 400, { error: 'A non-empty "jobId" is required' });
        }

        const jobs = await getJobs();
        const job = findJob(jobs, body.jobId);
        if (!job) return sendJson(res, 404, { error: `Job "${body.jobId}" was not found` });

        const ids = await loadSavedIds(savedJobsPath);
        if (!ids.includes(job.id)) {
          ids.push(job.id);
          await persistSavedIds(savedJobsPath, ids);
        }
        return sendJson(res, 200, { job, saved: true });
      }

      const savedMatch = url.pathname.match(/^\/api\/saved\/([^/]+)$/);
      if (req.method === "DELETE" && savedMatch) {
        let jobId;
        try {
          jobId = decodeURIComponent(savedMatch[1]);
        } catch {
          return sendJson(res, 400, { error: "Invalid job ID" });
        }
        const ids = await loadSavedIds(savedJobsPath);
        const remaining = ids.filter((id) => id !== jobId);
        if (remaining.length !== ids.length) await persistSavedIds(savedJobsPath, remaining);
        return sendJson(res, 200, { removed: ids.length !== remaining.length });
      }

      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      return sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err.status) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      return sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
