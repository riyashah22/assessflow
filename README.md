# AssessFlow

AssessFlow is a candidate assessment application built to demonstrate **TypeScript, Temporal, PostgreSQL, and Hasura**.

## Problem

A candidate assessment can take several days:

1. A recruiter adds multiple candidates and sends one assessment.
2. Temporal starts an independent workflow and invitation activity for each candidate.
3. Each workflow waits for its candidate to submit answers.
4. The answers are evaluated.
5. A reviewer makes the final decision.

A normal background process can lose its state if the server restarts while it is waiting. AssessFlow uses Temporal so the process continues safely after failures.

## How it works

```mermaid
flowchart LR
    A[Send assessment] --> B[Wait for submission]
    B --> C[Evaluate answers]
    C --> D[Wait for reviewer]
    D --> E[Store result]
```

### Assessment lifecycle sequence

The following sequence shows how the API, database, Temporal workflow, and notification activities cooperate for every candidate:

```mermaid
sequenceDiagram
    autonumber
    actor Recruiter
    participant UI as AssessFlow UI
    participant API as TypeScript API
    participant DB as PostgreSQL
    participant Temporal as Temporal Server
    participant Worker as Assessment Worker
    participant Notify as Notification Activity
    actor Candidate
    actor Reviewer

    Recruiter->>UI: Create assessment and add candidates
    UI->>API: POST /api/assessments/bulk
    API->>DB: Create one execution per candidate

    loop Each candidate
        API->>Temporal: Start assessment workflow
        Temporal->>Worker: Run invitation activity
        Worker->>Notify: Send assessment invitation
        Notify-->>Candidate: Invitation email
        Notify->>DB: Record delivery status

        Temporal-->>Worker: Wait durably for submission signal
        Candidate->>API: Submit answers
        API->>Temporal: Signal candidate submission
        Temporal->>Worker: Evaluate answers activity
        Worker->>DB: Store score and WAITING_REVIEW status

        Reviewer->>UI: Approve or reject candidate
        UI->>API: Submit review decision
        API->>Temporal: Signal reviewer decision
        Temporal->>Worker: Complete assessment activity
        Worker->>DB: Store final result
        Worker->>Notify: Send result notification
        Notify-->>Candidate: Result email
        Notify->>DB: Record delivery status
    end
```

- **TypeScript** implements the API, business logic, Temporal workflow, and activities.
- **Temporal** manages the long-running flow, deadlines, retries, candidate submission signal, and reviewer signal.
- **PostgreSQL** stores templates, assessments, results, and audit logs.
- **Hasura** provides a GraphQL API and console over the PostgreSQL data.
- **Docker Compose** runs the application and its required services locally.

## Temporal concepts used

The project intentionally keeps the workflow easy to follow:

- The workflow coordinates the complete assessment lifecycle.
- Activities update PostgreSQL, evaluate answers, and send notifications.
- A submission signal resumes the workflow when the candidate responds.
- A review signal resumes it when the reviewer decides.
- A durable timer sends a reminder and enforces the submission deadline.
- Activity retries handle temporary failures.

Workflow code is in [`src/workflows/parent-workflow.ts`](src/workflows/parent-workflow.ts), and activity code is in [`src/activities/assessment-activities.ts`](src/activities/assessment-activities.ts).

## Run the project

Requirements: Docker Desktop with Docker Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open:

| Service | URL |
| --- | --- |
| AssessFlow UI | `http://localhost:3000` |
| Temporal UI | `http://localhost:8080` |
| Hasura Console | `http://localhost:8081` |

The local Hasura admin secret is:

```text
local-hasura-secret
```

The UI automatically uses the seeded Backend Engineer template and authentication values. Add candidates as `name, email` lines and submit them together.

Use it in this order:

1. Add one or more candidates, then click **Create & notify candidates**.
2. Click **Simulate submit** for the new candidate.
3. Wait until the status becomes `WAITING REVIEW`.
4. Click **Approve**.
5. Open Temporal UI to inspect the workflow history.
6. Open Hasura Console to inspect the PostgreSQL tables.

## Main database tables

| Table | Purpose |
| --- | --- |
| `Organization` | Owns tenant data |
| `AssessmentTemplate` | Stores roles and questions |
| `AssessmentExecution` | Stores workflow status, input, evaluation, and decision |
| `AssessmentNotification` | Stores invitation, reminder, and result email delivery status |
| `AuditLog` | Records user actions |

## API endpoints

Requests require `x-api-key`, `x-organization-id`, and `x-actor-id` headers.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/templates` | Create a template |
| `POST` | `/api/assessments` | Start a Temporal workflow |
| `POST` | `/api/assessments/bulk` | Start one workflow per candidate |
| `GET` | `/api/assessments` | List assessments |
| `POST` | `/api/assessments/:id/submit` | Send the submission signal |
| `POST` | `/api/assessments/:id/review` | Send the reviewer signal |
| `POST` | `/api/assessments/:id/cancel` | Cancel the workflow |

## Email notifications

Invitation, reminder, and result emails run as Temporal activities. Each email uses a stable idempotency key, failed provider calls are retried by Temporal, and delivery status is stored in PostgreSQL for Hasura.

For real email delivery, add a Resend API key to `.env`:

```text
RESEND_API_KEY=re_...
EMAIL_FROM=AssessFlow <assessment@your-domain.com>
```

Without a key, local development records notifications with `SIMULATED` status and logs the email content.

## Development

```bash
pnpm install
pnpm prisma:generate
pnpm test
pnpm lint
pnpm build
```

To stop the services:

```bash
docker compose down
```

To stop the services and delete local database data:

```bash
docker compose down --volumes
```

## License

MIT © 2026 Vansh Shah
# assessment-flow
