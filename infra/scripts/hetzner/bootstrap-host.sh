#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — Hetzner hostini tayyorlash (T-021, ADR 0009). Root sifatida, idempotent:
#
#   sudo bash bootstrap-host.sh "<lgdeploy ochiq SSH kaliti>"
#
# Ubuntu 24.04: swap 2 GB, Docker (rasmiy repo), ufw (22, 80, 443), fail2ban, avtomatik xavfsizlik
# yangilanishlari, SSH — faqat kalit, root kira olmaydi; `lgdeploy` user (docker guruhi, sudo YO'Q) —
# GitHub Actions shu bilan kiradi; /opt/lg, /var/lib/lg, /var/backups/lg; systemd timerlar
# (lg-monitor — 5 daqiqa, lg-backup — har kuni 02:00 Toshkent). Server yo'qolsa — yangi hostda
# shu skript + runbook (docs/runbooks/hetzner-migration.md §Tiklash).
# ==============================================================================
set -euo pipefail

DEPLOY_KEY="${1:?lgdeploy ochiq SSH kaliti}"
[[ "$(id -u)" == 0 ]] || { echo "root kerak" >&2; exit 1; }
export DEBIAN_FRONTEND=noninteractive

if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi
echo 'vm.swappiness=10' >/etc/sysctl.d/99-lg.conf && sysctl -p /etc/sysctl.d/99-lg.conf >/dev/null

apt-get update -qq
apt-get install -y -qq ca-certificates curl ufw unattended-upgrades fail2ban age python3 >/dev/null
if ! command -v docker >/dev/null; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    >/etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin >/dev/null
fi
cat >/etc/docker/daemon.json <<'J'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "5" }, "live-restore": true }
J
systemctl restart docker

ufw default deny incoming >/dev/null && ufw default allow outgoing >/dev/null
for p in 22/tcp 80/tcp 443/tcp 443/udp; do ufw allow "$p" >/dev/null; done
ufw --force enable >/dev/null

cat >/etc/ssh/sshd_config.d/10-lg-hardening.conf <<'S'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
MaxAuthTries 3
S
sshd -t && systemctl reload ssh
dpkg-reconfigure -f noninteractive unattended-upgrades
systemctl enable --now fail2ban >/dev/null 2>&1

id lgdeploy >/dev/null 2>&1 || useradd -m -s /bin/bash lgdeploy
usermod -aG docker lgdeploy
install -d -m 0700 -o lgdeploy -g lgdeploy /home/lgdeploy/.ssh
echo "$DEPLOY_KEY" >/home/lgdeploy/.ssh/authorized_keys
chown lgdeploy:lgdeploy /home/lgdeploy/.ssh/authorized_keys && chmod 600 /home/lgdeploy/.ssh/authorized_keys
install -d -m 0755 -o lgdeploy -g lgdeploy /opt/lg /opt/lg/releases
install -d -m 0750 -o lgdeploy -g lgdeploy /var/lib/lg /var/backups/lg
install -d -m 0750 -o root -g lgdeploy /etc/lg
[[ -f /etc/lg/production.env ]] && chown root:lgdeploy /etc/lg/production.env && chmod 0640 /etc/lg/production.env

unit() { # unit <nom> <tavsif> <buyruq> <OnCalendar yoki OnUnitActiveSec qatori>
  cat >"/etc/systemd/system/$1.service" <<U
[Unit]
Description=$2
After=docker.service
[Service]
Type=oneshot
User=lgdeploy
ExecStart=$3
U
  cat >"/etc/systemd/system/$1.timer" <<U
[Unit]
Description=$2 (timer)
[Timer]
$4
Persistent=true
[Install]
WantedBy=timers.target
U
}
unit lg-monitor 'Legendary Group prod monitoring (T-016)' \
  /opt/lg/current/infra/scripts/monitor.sh $'OnBootSec=2min\nOnUnitActiveSec=5min'
unit lg-backup 'Legendary Group kunlik DB backup (T-021)' \
  '/opt/lg/current/infra/scripts/hetzner/backup.sh daily' 'OnCalendar=*-*-* 02:00:00 Asia/Tashkent'
systemctl daemon-reload
# Birinchi deploy'gacha /opt/lg/current yo'q — servis shunchaki yiqiladi, deploydan keyin ishlaydi.
systemctl enable --now lg-monitor.timer lg-backup.timer >/dev/null 2>&1
echo "✅ host tayyor"
