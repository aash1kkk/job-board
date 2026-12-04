import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

async function withServer(run) {
  const directory = await mkdtemp(join(tmpdir(), "job-board-test-"));
  const savedJobsPath = join(directory, "saved-jobs.json");
  const server = createApp({ savedJobsPath });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl, savedJobsPath);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}

async function request(baseUrl, path, options) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return { status: response.status, body: await response.json() };
}

test("GET /api/saved starts empty", async () => {
  await withServer(async (baseUrl) => {
    const result = await request(baseUrl, "/api/saved");
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, []);
  });
});

test("POST saves a known job and GET returns the full job", async () => {
  await withServer(async (baseUrl) => {
    const saved = await request(baseUrl, "/api/saved", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j2" }),
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.body.job.id, "j2");

    const listed = await request(baseUrl, "/api/saved");
    assert.equal(listed.status, 200);
    assert.deepEqual(listed.body.map((job) => job.id), ["j2"]);
  });
});

test("saving the same job twice keeps one copy", async () => {
  await withServer(async (baseUrl) => {
    const options = {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j1" }),
    };
    await request(baseUrl, "/api/saved", options);
    await request(baseUrl, "/api/saved", options);
    const listed = await request(baseUrl, "/api/saved");
    assert.deepEqual(listed.body.map((job) => job.id), ["j1"]);
  });
});

test("unknown jobs and invalid request bodies return clear errors", async () => {
  await withServer(async (baseUrl) => {
    const unknown = await request(baseUrl, "/api/saved", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "missing" }),
    });
    assert.equal(unknown.status, 404);
    assert.match(unknown.body.error, /missing.*not found/i);

    const invalid = await request(baseUrl, "/api/saved", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(invalid.status, 400);
    assert.match(invalid.body.error, /jobId/i);
  });
});

test("DELETE removes a saved job and is safe when repeated", async () => {
  await withServer(async (baseUrl) => {
    await request(baseUrl, "/api/saved", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j3" }),
    });
    const removed = await request(baseUrl, "/api/saved/j3", { method: "DELETE" });
    assert.deepEqual(removed, { status: 200, body: { removed: true } });
    const repeated = await request(baseUrl, "/api/saved/j3", { method: "DELETE" });
    assert.deepEqual(repeated, { status: 200, body: { removed: false } });
    assert.deepEqual((await request(baseUrl, "/api/saved")).body, []);
  });
});

test("saved jobs persist in the JSON file across app instances", async () => {
  const directory = await mkdtemp(join(tmpdir(), "job-board-persist-"));
  const savedJobsPath = join(directory, "saved-jobs.json");
  const first = createApp({ savedJobsPath });
  await new Promise((resolve) => first.listen(0, "127.0.0.1", resolve));
  const firstUrl = `http://127.0.0.1:${first.address().port}`;
  try {
    await request(firstUrl, "/api/saved", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jobId: "j4" }),
    });
  } finally {
    await new Promise((resolve) => first.close(resolve));
  }

  const second = createApp({ savedJobsPath });
  await new Promise((resolve) => second.listen(0, "127.0.0.1", resolve));
  try {
    const result = await request(`http://127.0.0.1:${second.address().port}`, "/api/saved");
    assert.deepEqual(result.body.map((job) => job.id), ["j4"]);
    assert.deepEqual(JSON.parse(await readFile(savedJobsPath, "utf8")), ["j4"]);
  } finally {
    await new Promise((resolve) => second.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
