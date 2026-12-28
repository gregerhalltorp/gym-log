# Setting up Google Cloud

What's described in `infra/`, and how to create it. You run all of this on your own computer, logged in as yourself. For why, see `docs/cloud.md`.

## No keys anywhere

| Who | Needs to reach | Proves who it is with |
|---|---|---|
| You | Google Cloud, Claude Console | Your own login |
| The release workflow on GitHub | Google Cloud | GitHub vouches for it; Google accepts only this repository's `main` branch |
| The server on Cloud Run | Firestore | It runs as its own Google account |
| The server on Cloud Run | Claude's API | Google vouches for it; Claude's API gives it a pass for ten minutes |
| Server on your computer | Claude | Claude Code, as now |

So there's nothing to store, change or leak.

One secret may come later: logging in with Google in the app may need a client secret. That's for step 4.

## Before the first time

Install [Terraform](https://developer.hashicorp.com/terraform/install) (1.11 or later) and [gcloud](https://cloud.google.com/sdk/docs/install).

**1. The project.** Its id has to be unique in the whole world and can't be changed. Pick one, such as `trana-` and a few characters.

```
gcloud auth login
gcloud billing accounts list          # the id is needed below

export PROJECT=trana-log-something
export BILLING=000000-000000-000000

gcloud projects create $PROJECT --name="Trana"
gcloud billing projects link $PROJECT --billing-account=$BILLING
gcloud config set project $PROJECT
gcloud services enable cloudresourcemanager.googleapis.com serviceusage.googleapis.com cloudbilling.googleapis.com
```

**2. Let Terraform act as you.**

```
gcloud auth application-default login
gcloud auth application-default set-quota-project $PROJECT
```

**3. A place for Terraform's memory.** It keeps a list of what it has created. With old versions saved, a mistake can be undone.

```
gcloud storage buckets create gs://$PROJECT-terraform --location=europe-north2 \
  --uniform-bucket-level-access --public-access-prevention
gcloud storage buckets update gs://$PROJECT-terraform --versioning
```

**4. Your values.** Copy `infra/terraform.tfvars.example` to `infra/terraform.tfvars` and fill it in. Git ignores it. The ids under `claude` come from the next section; leave them as they are until then.

## Creating and changing things

```
cd infra
terraform init -backend-config="bucket=$PROJECT-terraform"    # the first time
terraform plan       # what would change; changes nothing
terraform apply      # shows the plan again and asks first
```

- **Read the plan before saying yes.** The first one should only add things. Later, look for *destroy* and *must be replaced*.
- **If the first apply fails** saying a service hasn't been used or is disabled: switching it on takes a few minutes. Wait and run it again; it carries on where it stopped.
- **Commit `infra/.terraform.lock.hcl`** after the first `init`, so everybody gets the same versions.
- **Afterwards, set a spending limit** for the workspace `trana` in the Claude Console. The budget in Google only covers Google, and only sends mail.

## The server's access to Claude

Done by hand in the [Claude Console](https://platform.claude.com), after the first apply, since it needs the server's account in Google. There is a Terraform provider for it, but Claude's API refuses it for an individual organization (tried 28 Dec: 403 and 404). The Console allows it.

1. **A workspace** of its own, so that its cost and spending limit are separate.
2. **The number of the server's account** in Google:
   ```
   gcloud iam service-accounts describe server@$PROJECT.iam.gserviceaccount.com --format='value(uniqueId)'
   ```
3. **[Workload identity](https://platform.claude.com/keys/workload-identity) → Connect workload → Google Cloud:**

   | Field | Value |
   |---|---|
   | Audience | `https://api.anthropic.com` |
   | Service account unique ID (`sub`) | the number above; never reused, so nobody else can become our server |
   | Email | `server@<project>.iam.gserviceaccount.com` |
   | Workspace | the one from 1 |
   | Scope | `workspace:inference`: may ask Claude questions, nothing else |
   | Token lifetime | 600 seconds |

4. **Put the ids in `terraform.tfvars`,** under `claude`: the organization, the workspace (`wrkspc_…`), the service account (`svac_…`) and the rule (`fdrl_…`). They aren't secret: without Google vouching for the server they open nothing.

## Releases

Merging to `main` releases the server together with the app. The new version is started next to the one in use, and has to reach Claude and Firestore before it takes over. If it can't, nothing changes for anyone, and the app isn't released either.

GitHub needs to know where, once. Under the repository's Settings → Secrets and variables → Actions → **Variables**, or with `gh` from `infra/`:

```
gh variable set GCP_PROVIDER        --body "$(terraform output -raw github_provider)"
gh variable set GCP_RELEASE_ACCOUNT --body "$(terraform output -raw release_account)"
gh variable set GCP_IMAGES          --body "$(terraform output -raw server_images)"
```

They aren't secret. Without them the server is skipped and only the app is released.

**Is it alive?** `curl $(terraform output -raw server_url)/health` says `ok` for each thing it needs. `claude` not ok: look at the login attempts for the rule in the Claude Console.

**The first time,** `apply` starts Google's example page as a stand-in, since there's no server to run before the first release.

## What's in it

| File | What |
|---|---|
| `versions.tf` | Which tools, and where Terraform's memory is |
| `variables.tf` | What you can choose, with defaults |
| `project.tf` | Services switched on, Firestore, a place for the packed server, the budget |
| `cloud-run.tf` | The server: who's invited, limits, which Claude, at most one running |
| `identities.tf` | The server's and the release workflow's accounts, and what they may do |
| `outputs.tf` | What the release workflow will need |

What this costs with nobody using it: about nothing. Firestore, the budget and the accounts are free at our size, and stored packages cost at most a few cents.
