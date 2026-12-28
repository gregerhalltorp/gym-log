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

So there's nothing to store, change or leak. If `ANTHROPIC_API_KEY` is set somewhere, the library uses that instead, without saying so: never set it on Cloud Run.

One secret may come later: logging in with Google in the app may need a client secret. That's for step 4.

## Before the first time

Install [Terraform](https://developer.hashicorp.com/terraform/install) (1.11 or later), [gcloud](https://cloud.google.com/sdk/docs/install) and [ant](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart#installation), Claude's command line tool.

**1. The project.** Its id has to be unique in the whole world and can't be changed. Pick one, such as `gym-log-` and a few characters.

```
gcloud auth login
gcloud billing accounts list          # the id is needed below

export PROJECT=gym-log-something
export BILLING=000000-000000-000000

gcloud projects create $PROJECT --name="Gym log"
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

**4. Claude.** You need an organization in the [Claude Console](https://platform.claude.com), where you're admin. Its id is under Settings → Organization.

```
ant auth login --profile admin --scope org:admin
```

This is an admin login, so run `ant profile activate default` when you're done.

**5. Your values.** Copy `infra/terraform.tfvars.example` to `infra/terraform.tfvars` and fill it in. Git ignores it.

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
- **Afterwards, set a spending limit** for the workspace `gym-log` in the Claude Console. The budget in Google only covers Google, and only sends mail.

## What's in it

| File | What |
|---|---|
| `versions.tf` | Which tools, and where Terraform's memory is |
| `variables.tf` | What you can choose, with defaults |
| `project.tf` | Services switched on, Firestore, a place for the packed server, the budget |
| `identities.tf` | The server's and the release workflow's accounts, and what they may do |
| `claude.tf` | The server's access to Claude |
| `outputs.tf` | What the release workflow will need |

Cloud Run itself isn't here yet: it needs a packed server to run. That comes with the first release.

What this costs with nobody using it: about nothing. Firestore, the budget and the accounts are free at our size, and stored packages cost at most a few cents.
