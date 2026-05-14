#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
ok()   { echo -e "${GREEN}✓${NC} $*"; }
fail() { echo -e "${RED}✗${NC} $*"; }
info() { echo -e "${BLUE}→${NC} $*"; }
warn() { echo -e "${YELLOW}⚠${NC} $*"; }

CMD="${1:-help}"

check_deps() {
  info "Checking prerequisites…"
  for dep in node pnpm docker; do
    if command -v "$dep" &>/dev/null; then ok "$dep found"; else fail "$dep not found"; exit 1; fi
  done
  local node_ver; node_ver=$(node -v | sed 's/v//')
  local major; major=$(echo "$node_ver" | cut -d. -f1)
  if [ "$major" -lt 20 ]; then fail "Node 20+ required (found $node_ver)"; exit 1; fi
  ok "Node $node_ver"
}

generate_env() {
  if [ -f "$ROOT/.env" ]; then
    warn ".env already exists — skipping generation. Delete it to regenerate."
    return
  fi
  info "Generating .env from .env.example…"
  cp "$ROOT/.env.example" "$ROOT/.env"
  # Generate keys
  node -e "
const { generateKeyPairSync, randomBytes } = require('crypto');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const priv = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().replace(/\n/g, '\\\\n');
const pub  = publicKey.export({ type: 'spki', format: 'pem' }).toString().replace(/\n/g, '\\\\n');
const enc  = randomBytes(32).toString('hex');
const fs   = require('fs');
let env    = fs.readFileSync('$ROOT/.env', 'utf8');
env = env.replace(/^JWT_PRIVATE_KEY=.*/m, 'JWT_PRIVATE_KEY=\"' + priv + '\"');
env = env.replace(/^JWT_PUBLIC_KEY=.*/m,  'JWT_PUBLIC_KEY=\"' + pub + '\"');
env = env.replace(/^ENCRYPTION_KEY=.*/m,  'ENCRYPTION_KEY=' + enc);
fs.writeFileSync('$ROOT/.env', env);
console.log('Keys generated.');
"
  ok ".env generated with cryptographic keys"
}

case "$CMD" in
  setup)
    check_deps
    info "Installing dependencies…"
    cd "$ROOT" && pnpm install
    generate_env
    info "Starting Docker services…"
    cd "$ROOT/infra" && docker compose up -d
    info "Waiting for Postgres…"
    sleep 4
    info "Running migrations…"
    cd "$ROOT/apps/api" && npx prisma migrate deploy
    info "Seeding database…"
    cd "$ROOT/apps/api" && npx prisma db seed
    ok "Setup complete! Run: conserige start"
    ;;
  start)
    info "Starting Docker services…"
    cd "$ROOT/infra" && docker compose up -d
    info "Starting API…"
    cd "$ROOT" && pnpm --filter @conserige/api run start:dev &
    info "Starting web…"
    cd "$ROOT" && pnpm --filter @conserige/web run dev &
    ok "Services started. API: http://localhost:4000  Web: http://localhost:3001"
    ;;
  stop)
    info "Stopping Docker services…"
    cd "$ROOT/infra" && docker compose stop
    pkill -f "ts-node\|nest\|next" 2>/dev/null || true
    ok "Stopped"
    ;;
  update)
    info "Pulling latest code…"
    cd "$ROOT" && git pull
    info "Installing dependencies…"
    pnpm install
    info "Running migrations…"
    cd "$ROOT/apps/api" && npx prisma migrate deploy
    ok "Update complete. Restart with: conserige start"
    ;;
  status)
    info "Docker services:"
    cd "$ROOT/infra" && docker compose ps
    info "Health check:"
    curl -sf http://localhost:4000/health/ready && ok "API healthy" || fail "API not responding"
    ;;
  health)
    CHECKS=0; FAILS=0
    check() {
      if $2; then ok "$1"; ((CHECKS++)); else fail "$1"; ((FAILS++)); fi
    }
    check "API /health/ready" "curl -sf http://localhost:4000/health/ready >/dev/null"
    check "Web UI" "curl -sf http://localhost:3001 >/dev/null"
    check "Postgres" "docker exec \$(docker ps -qf name=postgres) pg_isready -U postgres >/dev/null 2>&1"
    check "Redis" "docker exec \$(docker ps -qf name=redis) redis-cli ping >/dev/null 2>&1"
    echo ""
    if [ "$FAILS" -eq 0 ]; then ok "All $CHECKS checks passed"; else fail "$FAILS/$((CHECKS+FAILS)) checks failed"; fi
    ;;
  backup)
    DEST="${2:-$ROOT/backups}"
    mkdir -p "$DEST"
    TS=$(date +%Y%m%d_%H%M%S)
    info "Backing up Postgres to $DEST/db_$TS.sql.gz…"
    source "$ROOT/.env" 2>/dev/null || true
    docker exec $(docker ps -qf name=postgres) pg_dump -U postgres conserige | gzip > "$DEST/db_$TS.sql.gz"
    ok "Backup saved: $DEST/db_$TS.sql.gz"
    ;;
  restore)
    DUMP="${2:-}"
    [ -z "$DUMP" ] && { fail "Usage: conserige restore <path-to-dump.sql.gz>"; exit 1; }
    info "Restoring from $DUMP…"
    gunzip -c "$DUMP" | docker exec -i $(docker ps -qf name=postgres) psql -U postgres conserige
    ok "Restore complete"
    ;;
  logs)
    SERVICE="${2:-api}"
    case "$SERVICE" in
      api)   cd "$ROOT/infra" && docker compose logs -f --tail=100 postgres redis ;;
      web)   journalctl -f -u conserige-web 2>/dev/null || tail -f /tmp/conserige-web.log ;;
      infra) cd "$ROOT/infra" && docker compose logs -f ;;
      *)     fail "Unknown service: $SERVICE (api|web|infra)"; exit 1 ;;
    esac
    ;;
  create-admin)
    info "Creating admin operator…"
    node -e "
const readline = require('readline');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise(r => rl.question(q, r));
async function main() {
  const email    = await ask('Email: ');
  const name     = await ask('Full name: ');
  const password = await ask('Password (min 8 chars): ');
  rl.close();
  const bcrypt = require('$ROOT/node_modules/.pnpm/bcryptjs@2.4.3/node_modules/bcryptjs');
  const hash   = bcrypt.hashSync(password, 12);
  const { PrismaClient } = require('$ROOT/node_modules/.pnpm/@prisma+client@5.22.0_prisma@5.22.0/node_modules/@prisma/client');
  const prisma = new PrismaClient();
  await prisma.\$connect();
  const tenant = await prisma.tenant.findFirst();
  if (!tenant) { console.error('No tenant found. Run setup first.'); process.exit(1); }
  await prisma.operator.upsert({
    where: { tenantId_email: { tenantId: tenant.id, email } },
    update: { passwordHash: hash, status: 'ACTIVE', role: 'ADMIN' },
    create: { tenantId: tenant.id, email, passwordHash: hash, fullName: name, role: 'ADMIN', status: 'ACTIVE' },
  });
  console.log('Admin created:', email);
  await prisma.\$disconnect();
}
main().catch(e => { console.error(e); process.exit(1); });
"
    ;;
  help|*)
    echo ""
    echo -e "${BLUE}Conserige Admin CLI${NC}"
    echo ""
    echo "Usage: conserige <command>"
    echo ""
    echo "Commands:"
    echo "  setup         Install deps, generate .env, start Docker, migrate, seed"
    echo "  start         Start all services (Docker + API + Web)"
    echo "  stop          Stop all services"
    echo "  update        Pull latest, install deps, migrate"
    echo "  status        Show service status"
    echo "  health        Run health checks"
    echo "  backup [path] Backup database"
    echo "  restore <file> Restore database"
    echo "  logs [service] Stream logs (api|web|infra)"
    echo "  create-admin  Create an admin operator interactively"
    echo ""
    ;;
esac
