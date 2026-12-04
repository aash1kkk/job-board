# Job board

The project is a simple Job Board Application built using Node.js, HTML, CSS, and JavaScript. The main objective was to allow students to save interesting job opportunities and access them later. We implemented a Save button for every job listed on the webpage, allowing users to bookmark jobs they are interested in. We also created a separate Saved Jobs section on the same page to display all bookmarked jobs. On the backend, we implemented three REST API endpoints: POST /api/saved to save a job, GET /api/saved to retrieve saved jobs, and DELETE /api/saved/:jobId to remove a saved job. We used a JSON file (saved-jobs.json) to store saved job IDs, ensuring that saved jobs persist even after refreshing the page or restarting the server. We also implemented duplicate prevention so that saving the same job multiple times does not create duplicate entries. If a user tries to save an invalid job ID, the API returns a clear error instead of crashing. Finally, we wrote automated tests using Node.js's built-in test runner to verify saving, retrieving, deleting, duplicate prevention, error handling, and data persistence. The project keeps the implementation lightweight without requiring any external packages or database.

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
