const jobsList = document.getElementById("jobs");
const savedList = document.getElementById("saved-jobs");
const search = document.getElementById("search");
const status = document.getElementById("status");

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json", ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function jobDetails(job) {
  const details = document.createElement("div");
  details.className = "job-details";
  const title = document.createElement("strong");
  title.textContent = job.title;
  const meta = document.createElement("div");
  meta.className = "muted";
  meta.textContent = `${job.company} · ${job.location} · Rs ${job.stipend.toLocaleString("en-IN")} a month`;
  details.append(title, meta);
  return details;
}

async function showJobs(query = "") {
  try {
    const [jobs, saved] = await Promise.all([
      api(`/api/jobs?q=${encodeURIComponent(query)}`),
      api("/api/saved"),
    ]);
    const savedIds = new Set(saved.map((job) => job.id));
    jobsList.replaceChildren();
    for (const job of jobs) {
      const item = document.createElement("li");
      item.append(jobDetails(job));
      const button = document.createElement("button");
      button.textContent = savedIds.has(job.id) ? "Saved" : "Save";
      button.disabled = savedIds.has(job.id);
      button.addEventListener("click", async () => {
        try {
          await api("/api/saved", { method: "POST", body: JSON.stringify({ jobId: job.id }) });
          status.textContent = "";
          await showJobs(search.value);
        } catch (error) {
          status.textContent = error.message;
        }
      });
      item.append(button);
      jobsList.append(item);
    }
    renderSaved(saved);
  } catch (error) {
    status.textContent = error.message;
  }
}

function renderSaved(jobs) {
  savedList.replaceChildren();
  if (jobs.length === 0) {
    const empty = document.createElement("li");
    empty.textContent = "No saved jobs yet.";
    savedList.append(empty);
    return;
  }
  for (const job of jobs) {
    const item = document.createElement("li");
    item.append(jobDetails(job));
    const button = document.createElement("button");
    button.textContent = "Remove";
    button.addEventListener("click", async () => {
      try {
        await api(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" });
        status.textContent = "";
        await showJobs(search.value);
      } catch (error) {
        status.textContent = error.message;
      }
    });
    item.append(button);
    savedList.append(item);
  }
}

search.addEventListener("input", () => showJobs(search.value));
showJobs();
