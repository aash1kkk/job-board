# Job board

A small job board for an insiderOne work sample. The jobs and companies are fictional.

## Run it

You need Node 20 or newer. There are no packages to install.

```sh
npm start      # then open http://localhost:3000
npm test       # runs the tests with Node's built-in test runner
```

## What is here

- `server.js`: the web server and JSON API.
- `lib/jobs.js`: reading and searching the jobs.
- `jobs.json`: the available jobs.
- `public/`: the page and its browser script.
- `test/`: tests using Node's built-in test runner.
- `saved-jobs.json`: created automatically when the first job is saved.

## Saved jobs feature

Added a Save button to each job, a Saved jobs section on the same page, and a Remove button for saved jobs. The API supports `POST /api/saved`, `GET /api/saved`, and `DELETE /api/saved/:jobId`. Saved job IDs are stored in `saved-jobs.json`, so they remain available after a page reload or server restart.

**Decision:** I store job IDs rather than copies of job objects. This keeps the saved file small and means the saved list always uses the latest job details from `jobs.json`.

**Next:** I would add user accounts so saved jobs are private to each student, and validate the API with more malformed-input and concurrent-request tests.
