# WIPStudio

> [!WARNING]
> This project is currently under active development.
> Expect breaking changes, unstable APIs, and missing functionality until the first stable release.
> Contributions and feedback are welcome!

A self-hosted collaborative platform for music producers to share, review, and gather feedback on audio tracks. Built for teams and artists who need a centralized place to manage work-in-progress recordings with version control and time-stamped comments.

Self-hosted alternative to [Highnote](https://highnote.fm), [Boombox](https://boombox.io).

## Features

- **Project Management** - Organize your music production work into projects
- **Track Versioning** - Upload multiple versions of tracks, with optional labeled stems per version
- **Time-stamped Comments** - Leave feedback at specific points in the audio with threaded replies
- **Collaboration** - All signed-in users share access to every project
- **Notifications** - In-app and email notifications for new tracks, versions, and comments
- **Authentication** - Email/password auth with optional OIDC/SSO support
- **S3 Storage** - Store audio files in any S3-compatible storage (AWS S3, RustFS, etc.)

## Installation

1. **Download the required files**

  ```bash
  mkdir wipstudio && cd wipstudio
  curl -O https://raw.githubusercontent.com/pruizlezcano/wipstudio/main/docker-compose.yml
  curl -O https://raw.githubusercontent.com/pruizlezcano/wipstudio/main/.env.example
  mv .env.example .env
  ```

2. **Configure**

  Edit `.env` with your values (see [Configuration](#configuration) below).

3. **Deploy**

   ```bash
   docker compose up -d
   ```

   This starts WIPStudio, PostgreSQL, RustFS (S3 storage), and Caddy (reverse proxy). The migration container runs to completion before the application starts. Set `WIPSTUDIO_IMAGE` to the image containing the migration command when using a custom build.

For Kubernetes or manual deployments, run `bun scripts/migrate.ts` with `DATABASE_URL` set before starting the application. The command holds a PostgreSQL advisory lock while applying migrations. A failed migration exits unsuccessfully and must block the application rollout. Web startup no longer runs migrations or waveform backfills.

## Configuration

All configuration is done via environment variables in `.env`.

### Application

| Variable   | Description                      |
| ---------- | -------------------------------- |
| `WEB_URL`  | Public URL of your application   |
| `APP_NAME` | Instance display name (default: `WIPStudio`) |
| `APP_LOGO_URL` | Logo image URL or same-origin path (default: built-in logo) |

Branding is read when the application starts; change the environment and restart the app container to update it without rebuilding the image. Logo URLs must use HTTP(S) or a same-origin path such as `/logo.png`. Browsers must be able to access the image. Invalid or unavailable logos fall back to the built-in logo.

### Reverse Proxy (Caddy)

| Variable    | Description                        |
| ----------- | ---------------------------------- |
| `S3_HOST`| S3 service hostname                |
| `S3_PORT`| S3 service port                    |
| `APP_HOST`  | WIPStudio application hostname     |
| `APP_PORT`  | WIPStudio application port         |

### Authentication

| Variable                       | Description                                   | Default    |
| ------------------------------ | --------------------------------------------- | ---------- |
| `BETTER_AUTH_SECRET`           | Secret key for session encryption             | *Required* |
| `REQUIRE_EMAIL_VERIFICATION`   | Require email verification on sign up         | `false`    |
| `DISABLE_SIGN_UP`              | Disable new user registration                 | `false`    |
| `DISABLE_EMAIL_PASSWORD_AUTH`  | Disable email/password auth (OIDC only)       | `false`    |

### Database

| Variable            | Description              |
| ------------------- | ------------------------ |
| `POSTGRES_USER`     | PostgreSQL username      |
| `POSTGRES_PASSWORD` | PostgreSQL password      |
| `POSTGRES_DB`       | Database name            |
| `DATABASE_URL`      | Full connection string   |

### S3 Storage

| Variable               | Description             |
| ---------------------- | ----------------------- |
| `S3_ENDPOINT`          | S3 endpoint URL         |
| `S3_ACCESS_KEY_ID`     | S3 access key           |
| `S3_SECRET_ACCESS_KEY` | S3 secret key           |
| `S3_BUCKET`            | Bucket name for uploads |
| `S3_REGION`            | S3 region               |

### File Upload

| Variable            | Description                            | Default         |
| ------------------- | -------------------------------------- | --------------- |
| `UPLOAD_CHUNK_SIZE` | Chunk size for multipart uploads       | `5242880` (5MB) |

### Email (Optional)

| Variable         | Description                      |
| ---------------- | -------------------------------- |
| `EMAIL_ENABLED`  | Enable email notifications       |
| `SMTP_HOST`      | SMTP server host                 |
| `SMTP_PORT`      | SMTP server port                 |
| `SMTP_USER`      | SMTP username                    |
| `SMTP_PASSWORD`  | SMTP password or app password    |
| `EMAIL_FROM`     | From address for emails          |

### OIDC/SSO (Optional)

| Variable               | Description                                       | Default |
| ---------------------- | ------------------------------------------------- | ------- |
| `OPENID_ENABLED`       | Enable OIDC authentication                        | `false` |
| `OPENID_NAME`          | Display name for the provider                     |         |
| `OPENID_ID`            | Provider identifier                               |         |
| `OPENID_CLIENT_ID`     | OAuth client ID                                   |         |
| `OPENID_CLIENT_SECRET` | OAuth client secret                               |         |
| `OPENID_REDIRECT_URI`  | OAuth redirect URI                                |         |
| `OPENID_DISCOVERY_URL` | OpenID Connect discovery URL                      |         |
| `OPENID_SCOPES`        | OAuth scopes (default: `openid profile email`)    |         |


## License

This project is licensed under the GNU General Public License v3.0 - see the [LICENSE](LICENSE) file for details.

Waveform data can be backfilled separately with `bun run backfill:waveform-peaks` after configuring PostgreSQL and S3. Failed files are reported and can be retried on a later run.

Filesystem storage is available with `STORAGE_BACKEND=filesystem` and an absolute `STORAGE_PATH` backed by a persistent volume. It requires a `BETTER_AUTH_SECRET` of at least 32 characters. Uploads are streamed through the web process and limited by `MAX_UPLOAD_BYTES` (default 5 GiB); configure the reverse proxy and volume capacity accordingly. Run a single replica with this backend and back up the uploads volume together with PostgreSQL. Existing S3 data is not automatically migrated.

Server-side waveform generation skips files larger than `MAX_WAVEFORM_INPUT_BYTES` (default 16 MiB) to limit input buffering. The upload still succeeds; waveform metadata may be unavailable for larger files. This limit does not bound decoded audio size.

Every signed-in user can view, edit, and delete every project and its contents. Configure authentication accordingly; for Keycloak-only access, disable email/password authentication and restrict the OIDC group. Projects remain available if their creator account is deleted.

Set `OPENID_REQUIRED_GROUP` and `OPENID_USERINFO_URL` together to require exact group membership at OIDC sign-in. The provider must include a `groups` array in its authenticated UserInfo response. Missing claims or UserInfo failures deny sign-in. Disable email/password authentication separately for OIDC-only access. Existing app sessions are not immediately revoked when group membership changes.

Set `OPENID_AUTO_REDIRECT=true` to send unauthenticated visitors directly to the configured OIDC provider. It defaults to off and requires a complete OIDC configuration. Failed sign-ins return to the sign-in page instead of retrying automatically.

Stems are optional audio files attached to a specific track version. All signed-in users can add, download, and delete them; they do not replace the version’s main mix or change its comments. Stem uploads use a single PUT and must finish within 15 minutes; S3 single-upload limits and the filesystem `MAX_UPLOAD_BYTES` limit apply. Configure `BETTER_AUTH_SECRET` with at least 32 characters for stem uploads. Run the migrations before starting the updated application.
